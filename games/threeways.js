/* Three ways 三种猜法 — game room version (Monikers / Fishbowl style).
   Step 1, the bowl: every non-leader phone secretly writes 1 word or short name (30 s, "Pick one for me"
   fills the box from a deck) while the leader picks a category. Bowl = players' words + deck words to make 5.
   Then the same bowl comes back for 3 rounds of 40 s (60 s on Extended): describe it, ONE word only, act it out.
   The leader's phone shows the word with Got it / Skip / Foul / Oops; Got it opens "Who guessed it?" (+ Nobody).
   The host screen shows the round rule, timer, dots and the actor, never the live word.
   Points: R1 and R2 +1 leader / +1 guesser, R3 +2 / +2, all words in a round before time: +2 leader. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD = root.PD || {};
  if (!PDR || !PDR.registerGame) return;
  var ID = 'threeways';
  var WRITE_SECS = 30, MAX_CHARS = 30, BOWL_MIN = 5, BOWL_MAX = 7, ROUND_SECS = 40, BONUS = 2; // rounds scale with Extended (×1.5)
  var INTRO1_MS = 8000, INTRO_MS = 5000, COUNT_MS = 3000, GRACE_MS = 12000, SUM_MS = 20000, DEBOUNCE = 350;
  var RICON = ['🗣️', '☝️', '🎭']; // word diet: one icon per round (describe, one word, act)
  function noPy(b) { return { en: b.en, zh: b.zh }; }
  var ROUNDS = [
    { n: 1, pts: 1, name: { en: 'Describe it', zh: '描述', py: 'miáoshù' },
      rule: { en: 'Say anything except the word itself.', zh: '什么都可以说，就是不能说这个词。', py: 'shénme dōu kěyǐ shuō, jiùshì bù néng shuō zhège cí.' },
      others: { en: 'The leader describes. Shout your guesses!', zh: '主持人描述，大声猜！' } },
    { n: 2, pts: 1, name: { en: 'One word only', zh: '只说一个词', py: 'zhǐ shuō yí ge cí' },
      rule: { en: 'Give a one-word clue. Just one!', zh: '只能说一个词提示。', py: 'zhǐ néng shuō yí ge cí tíshì.' },
      others: { en: 'The leader says ONE word. Think back to round 1!', zh: '主持人只说一个词。想想第1轮的提示！' } },
    { n: 3, pts: 2, name: { en: 'Act it out', zh: '表演', py: 'biǎoyǎn' },
      rule: { en: 'No talking. Act it out!', zh: '不许说话，只能比划。', py: 'bù xǔ shuōhuà, zhǐ néng bǐhua.' },
      others: { en: 'No talking from the leader. Watch and guess!', zh: '主持人不能说话。看表演，大声猜！' } }
  ];
  var FALLBACK_DECK = { id: 'mixed', name: { en: 'Mixed', zh: '大杂烩', py: 'dà záhuì' }, color: '#12a47a', words: [
    { en: 'Dumplings', zh: '饺子', py: 'jiǎozi' }, { en: 'Moon', zh: '月亮', py: 'yuèliang' }, { en: 'Red envelope', zh: '红包', py: 'hóngbāo' },
    { en: 'Fireworks', zh: '烟花', py: 'yānhuā' }, { en: 'Panda', zh: '熊猫', py: 'xióngmāo' }, { en: 'Lantern', zh: '灯笼', py: 'dēnglong' },
    { en: 'Chopsticks', zh: '筷子', py: 'kuàizi' }] };
  // Extra family filter on top of PDR.cleanText (the shell's light rude-word list).
  var BLOCK_EN = /\b(sex\w*|naked|nude\w*|kill\w*|murder\w*|suicide|drugs?|cocaine|weed|meth|beer|vodka|drunk|gun|guns|bomb\w*|terroris\w*|hitler|damn|hell|crap|butthole|poop\s*face)\b/i;
  var BLOCK_ZH = /(性交|做爱|色情|裸|毒品|大麻|自杀|杀人|枪|炸弹|希特勒|屁眼)/;

  // ---------- room rules ----------
  // The room rules card for this game lives in data/room-rules.js. Guard: if that file didn't load, give the
  // card a minimal room entry so it never falls back to the one-phone "pass the phone" wording.
  PD.roomRules = PD.roomRules || {};
  if (!PD.roomRules[ID]) PD.roomRules[ID] = {
    steps: [{ en: 'Everyone but the leader writes 1 secret word for the bowl on their phone. Then 3 rounds: describe, one word, act it out.', zh: '除主持人外，每人在手机上秘密写一个词放进碗里。然后三轮：描述、一个词、表演。' }],
    short: [{ en: 'Pick a category, then give clues for the bowl 3 rounds in a row.', zh: '选类别，然后连续三轮给提示。' }],
    role: { leader: { en: 'You give the clues.', zh: '你来给提示。' }, others: { en: 'Write one secret word for the bowl.', zh: '写一个秘密词放进碗里。' } }
  };

  // ---------- helpers ----------
  function isZh(s) { return /[\u3400-\u9fff\uf900-\ufaff]/.test(s); }
  function tidy(s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return (Array.from ? Array.from(s) : s.split('')).slice(0, MAX_CHARS).join('').trim();
  }
  function familyOk(s) {
    s = String(s || '');
    if (PDR.cleanText && !PDR.cleanText(s)) return false;
    return !(BLOCK_EN.test(s) || BLOCK_ZH.test(s.replace(/\s+/g, '')));
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s.,!?'"’“”·\-_。，！？、]+/g, ''); }
  function itemKeys(w) { var k = []; if (w.en) k.push(norm(w.en)); if (w.zh) k.push(norm(w.zh)); return k.filter(Boolean); }
  function plain(w) { return { en: w.en || '', zh: w.zh || '', py: w.py || '' }; }
  function deckById(api, id) {
    var d = null;
    (api.decks || []).forEach(function (x) { if (x.id === id) d = x; });
    return d;
  }
  function randomDeck(api) { var ds = api.decks || []; return ds.length ? ds[Math.floor(Math.random() * ds.length)] : FALLBACK_DECK; }
  function curDeck(api) { return (api.g.deck && deckById(api, api.g.deck.id)) || (api.g.deck && api.g.deck.id === 'mixed' ? FALLBACK_DECK : null); }
  // A typed word that matches a deck word (English or Chinese) gets the deck's full bilingual card.
  function matchDeck(api, text) {
    var k = norm(text), hit = null;
    if (!k) return null;
    var decks = (api.decks || []).slice();
    var pref = curDeck(api);
    if (pref) decks.unshift(pref);
    for (var i = 0; i < decks.length && !hit; i++) {
      var ws = decks[i].words || [];
      for (var j = 0; j < ws.length; j++) if (norm(ws[j].en) === k || (ws[j].zh && norm(ws[j].zh) === k)) { hit = ws[j]; break; }
    }
    return hit ? plain(hit) : null;
  }
  function seatIdx(api) { var s = {}; api.players.forEach(function (p, i) { s[p.id] = i; }); return s; }
  function isOther(api, pid) { return api.others.some(function (p) { return p.id === pid; }); }
  function W(g) { return (g.words || []).length; }
  function gotIn(g, r) { return g.results && g.results[r] ? g.results[r].filter(function (x) { return x != null; }).length : 0; }
  function foulsIn(g, r) { return g.fouls && g.fouls[r] ? g.fouls[r].filter(Boolean).length : 0; }
  function debounced(api) { var g = api.g, t = api.now(); if (g.lastTap && t - g.lastTap < DEBOUNCE) return true; g.lastTap = t; return false; }

  // ---------- step 1: writing the bowl ----------
  function writersLeft(api) {
    var g = api.g;
    return api.activeIds().filter(function (id) { return id !== api.leader.id && !g.entries[id]; });
  }
  function maybeClose(api) { if (api.g.deck && !writersLeft(api).length) closeWriting(api); }
  function chooseDeck(api, id) {
    var g = api.g;
    if (g.step !== 'write' || g.deck) return;
    var d = deckById(api, id) || randomDeck(api);
    g.deck = { id: d.id, name: d.name, color: d.color || '#12a47a' };
    api.sfx('tap');
    maybeClose(api);
  }
  function closeWriting(api) {
    var g = api.g;
    if (g.step !== 'write') return;
    api.clearTimer('write');
    if (!g.deck) { var rd = randomDeck(api); g.deck = { id: rd.id, name: rd.name, color: rd.color || '#12a47a' }; }
    var seen = {}, bowl = [], dupes = 0, blocked = 0;
    var seat = seatIdx(api);
    Object.keys(g.entries).sort(function (a, b) { return (seat[a] || 0) - (seat[b] || 0); }).forEach(function (pid) {
      var e = g.entries[pid];
      if (!familyOk(e.en) || !familyOk(e.zh)) { blocked++; return; }
      var keys = itemKeys(e), prev = null;
      keys.forEach(function (k) { if (seen[k] != null) prev = seen[k]; });
      if (prev != null) { bowl[prev].by.push(pid); dupes++; return; }
      var w = plain(e); w.by = [pid];
      keys.forEach(function (k) { seen[k] = bowl.length; });
      bowl.push(w);
    });
    var cut = 0;
    if (bowl.length > BOWL_MAX) { cut = bowl.length - BOWL_MAX; bowl = (PD.shuffle ? PD.shuffle(bowl) : bowl).slice(0, BOWL_MAX); }
    var need = Math.max(0, BOWL_MIN - bowl.length);
    // Deck words a phone was offered by "Pick one for me" but didn't use stay out (that phone has seen them).
    var shown = {};
    (g.offered || []).forEach(function (k) { shown[k] = true; });
    var d = curDeck(api) || FALLBACK_DECK;
    for (var tries = 0; need > 0 && tries < 4; tries++) {
      var pool = api.draw(d.words, 'deck:' + d.id, need);
      if (!pool.length) break;
      for (var i = 0; i < pool.length && need > 0; i++) {
        var dw = plain(pool[i]), ks = itemKeys(dw);
        if (!ks.length || ks.some(function (k) { return seen[k] != null || shown[k]; })) continue;
        dw.by = [];
        ks.forEach(function (k) { seen[k] = bowl.length; });
        bowl.push(dw);
        need--;
      }
      if (tries === 2 && need > 0) d = FALLBACK_DECK;
    }
    g.words = PD.shuffle ? PD.shuffle(bowl) : bowl;
    g.bowlInfo = { mine: g.words.filter(function (w) { return w.by.length; }).length, deck: g.words.filter(function (w) { return !w.by.length; }).length, dupes: dupes, blocked: blocked, cut: cut };
    var n = g.words.length;
    g.results = ROUNDS.map(function () { var a = []; for (var j = 0; j < n; j++) a.push(null); return a; });
    g.fouls = ROUNDS.map(function () { var a = []; for (var j = 0; j < n; j++) a.push(false); return a; });
    g.stacks = ROUNDS.map(function () { return []; });
    g.bonus = ROUNDS.map(function () { return false; });
    g.sugg = {};
    g.r = 0;
    g.prev = null;
    g.step = 'intro';
    api.setTimer('intro', INTRO1_MS);
    api.sfx('reveal');
  }

  // ---------- rounds ----------
  function beginCount(api) {
    var g = api.g;
    if (g.step !== 'intro') return;
    api.clearTimer('intro');
    g.step = 'count';
    api.setTimer('go', COUNT_MS);
    api.sfx('tick');
  }
  function beginPlay(api) {
    var g = api.g;
    if (g.step !== 'count') return;
    g.step = 'play';
    var idx = g.words.map(function (_, i) { return i; });
    g.queue = PD.shuffle ? PD.shuffle(idx) : idx;
    g.picking = null;
    g.timeUp = false;
    g.lastGot = null;
    g.seq = (g.seq || 0) + 1;
    api.setTimer('play', api.secs(ROUND_SECS) * 1000);
    api.sfx('good');
  }
  function endRound(api, cleared) {
    var g = api.g;
    if (g.step !== 'play') return;
    api.clearTimer('play');
    api.clearTimer('grace');
    var r = g.r;
    if (cleared) { g.bonus[r] = true; api.award(api.leader.id, BONUS); api.sfx('reveal'); } else api.sfx('end');
    g.prev = { r: r, cleared: !!cleared };
    g.picking = null;
    g.lastGot = null;
    g.queue = [];
    if (r < ROUNDS.length - 1) {
      g.r = r + 1;
      g.step = 'intro';
      api.setTimer('intro', INTRO_MS);
    } else {
      g.step = 'summary';
      api.setTimer('sum', SUM_MS);
    }
  }
  function afterPick(api) {
    var g = api.g;
    if (gotIn(g, g.r) >= W(g)) return endRound(api, !g.timeUp);
    if (!g.queue.length) return endRound(api, false);
    if (g.timeUp) return endRound(api, false);
  }
  // Oops: take back the last Got it of round r (points off, word back in front if the round is live, bonus off).
  function undo(api, r) {
    var g = api.g, st = g.stacks[r];
    if (!st || !st.length) return false;
    var last = st.pop(), pts = ROUNDS[r].pts;
    g.results[r][last.i] = null;
    api.award(api.leader.id, -pts);
    api.award(last.who, -pts);
    if (g.bonus[r]) { g.bonus[r] = false; api.award(api.leader.id, -BONUS); if (g.prev && g.prev.r === r) g.prev.cleared = false; }
    if (g.step === 'play' && r === g.r) {
      g.queue.unshift(last.i);
      g.lastGot = st.length ? { i: st[st.length - 1].i, who: st[st.length - 1].who } : null;
    }
    g.seq = (g.seq || 0) + 1;
    api.sfx('skip');
    return true;
  }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    var n = W(g);
    var lines = ROUNDS.map(function (R, r) {
      var got = gotIn(g, r), per = {};
      if (got) per[api.leader.id] = got * R.pts;
      (g.results[r] || []).forEach(function (who) { if (who != null) per[who] = (per[who] || 0) + R.pts; });
      if (g.bonus[r]) per[api.leader.id] = (per[api.leader.id] || 0) + BONUS;
      var parts = Object.keys(per).filter(function (id) { return per[id] > 0; }).map(function (id) { return '+' + per[id] + ' ' + api.name(id); });
      return { text: { en: 'Round ' + R.n + ' ' + R.name.en + ': ' + got + ' of ' + n + (g.bonus[r] ? ' (all clear!)' : ''), zh: '第' + R.n + '轮 ' + R.name.zh + '：' + got + '/' + n + (g.bonus[r] ? '（全部猜完！）' : '') }, pts: parts.join(', ') };
    });
    var b = g.bowlInfo || {};
    if (b.mine) lines.push({ text: { en: b.mine + ' of ' + n + ' words came from the family', zh: n + '个词里有' + b.mine + '个是家人写的' }, pts: '' });
    var total = gotIn(g, 0) + gotIn(g, 1) + gotIn(g, 2);
    api.finish({ title: total === n * 3 ? { en: 'Three for three!', zh: '三轮全猜完！' } : { en: 'Three ways: ' + total + ' of ' + (n * 3) + ' guessed', zh: '三种猜法：猜对' + total + '/' + (n * 3) }, lines: lines });
  }
  function table(g) {
    return (g.words || []).map(function (w, i) {
      return { w: { en: w.en, zh: w.zh, py: w.py }, by: w.by.slice(), r: ROUNDS.map(function (_, r) { return g.results[r][i] != null ? 'y' : (g.fouls[r][i] ? 'f' : 'n'); }) };
    });
  }
  function dots(g) {
    var r = g.r;
    return (g.words || []).map(function (_, i) { return g.results[r][i] != null ? 'y' : (g.fouls[r][i] ? 'f' : ''); });
  }
  function prevView(g) {
    if (!g.prev) return null;
    var r = g.prev.r;
    return { r: r, got: gotIn(g, r), n: W(g), fouls: foulsIn(g, r), cleared: !!g.bonus[r] };
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Three ways', zh: '三种猜法', py: 'sān zhǒng cāi fǎ' },
    blurb: { en: 'Everyone writes a secret word for the bowl. Then 3 rounds: describe, one word, act it out.', zh: '每人写一个秘密词放进碗里，然后三轮：描述、一个词、表演。' },
    color: '#12a47a',
    minPlayers: 3,

    start: function (api) {
      var g = api.g;
      g.step = 'write';
      g.entries = {};   // pid -> {en, zh, py}: secret, only to its writer until play
      g.sugg = {};      // pid -> {w, n}: "Pick one for me" suggestion, only to that phone
      g.reject = {};    // pid -> count of words the family filter refused
      g.offered = [];   // keys of deck words shown as suggestions (kept out of the deck fill)
      g.deck = null;
      api.setTimer('write', api.secs(WRITE_SECS) * 1000);
    },

    // A writer dropped or sat out: if everyone still here has written (and the category is set), go on now.
    onPlayers: function (api) { if (api.g.step === 'write') maybeClose(api); },

    act: function (api, pid, a, v) {
      var g = api.g;
      var isL = pid === api.leader.id;
      if (!api.inGame(pid)) return;

      // ---- writing ----
      if (g.step === 'write') {
        if (a === 'cat' && isL) return chooseDeck(api, String(v || ''));
        if (isL || g.entries[pid]) return;
        if (a === 'suggest') {
          var d = curDeck(api) || randomDeck(api);
          var ws = (d.words || []).filter(function (w) { return !(g.sugg[pid] && g.sugg[pid].w.en === w.en); });
          if (!ws.length) return;
          var pick = plain(ws[Math.floor(Math.random() * ws.length)]);
          g.sugg[pid] = { w: pick, n: ((g.sugg[pid] && g.sugg[pid].n) || 0) + 1 };
          g.offered = (g.offered || []).concat(itemKeys(pick)).slice(-200);
          delete g.reject[pid];
          return;
        }
        if (a === 'write') {
          var text = tidy(v);
          if (!text) return;
          if (!familyOk(text)) { g.reject[pid] = (g.reject[pid] || 0) + 1; return; }
          var s = g.sugg[pid] && g.sugg[pid].w;
          var item = (s && (norm(s.en) === norm(text) || (s.zh && norm(s.zh) === norm(text)))) ? plain(s) : matchDeck(api, text);
          if (!item) item = isZh(text) ? { en: '', zh: text, py: '' } : { en: text, zh: '', py: '' };
          g.entries[pid] = item;
          delete g.reject[pid];
          api.sfx('tap');
          return maybeClose(api);
        }
        return;
      }

      if (!isL) return; // after writing, only the leader drives
      if (a === 'start' && g.step === 'intro') return beginCount(api);
      if (a === 'undo' && (g.step === 'intro' || g.step === 'summary') && g.prev) {
        if (debounced(api)) return;
        undo(api, g.prev.r);
        return;
      }
      if (a === 'end' && g.step === 'summary') return finish(api);
      if (g.step !== 'play') return;

      if (a === 'pick') {
        if (g.picking == null) return;
        var who = String(v || '');
        var i = g.picking;
        if (who === 'none') { g.picking = null; g.lastTap = api.now(); if (g.timeUp) endRound(api, false); return; }
        if (!isOther(api, who)) return; // the leader can't guess their own clue
        g.picking = null;
        g.lastTap = api.now();
        if (g.results[g.r][i] == null) {
          var pts = ROUNDS[g.r].pts;
          g.results[g.r][i] = who;
          g.stacks[g.r].push({ i: i, who: who });
          api.award(api.leader.id, pts);
          api.award(who, pts);
          var qi = g.queue.indexOf(i);
          if (qi >= 0) g.queue.splice(qi, 1);
          g.lastGot = { i: i, who: who };
          g.seq = (g.seq || 0) + 1;
          api.sfx('good');
        }
        return afterPick(api);
      }
      if (g.picking != null) return; // the "who guessed" sheet is open: Got it / Skip / Foul / Oops wait
      if (a === 'got') {
        if (!g.queue.length || debounced(api)) return;
        g.picking = g.queue[0];
        api.sfx('tap');
        return;
      }
      if (a === 'skip') {
        if (debounced(api)) return;
        if (g.queue.length > 1) g.queue.push(g.queue.shift());
        g.seq = (g.seq || 0) + 1;
        api.sfx('skip');
        return;
      }
      if (a === 'foul') {
        if (!g.queue.length || debounced(api)) return;
        var fi = g.queue.shift();
        g.fouls[g.r][fi] = true;
        g.seq = (g.seq || 0) + 1;
        api.sfx('skip');
        if (!g.queue.length) endRound(api, false);
        return;
      }
      if (a === 'undo') {
        if (debounced(api)) return;
        undo(api, g.r);
        return;
      }
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'write') return closeWriting(api);
      if (name === 'intro') return beginCount(api);
      if (name === 'go') return beginPlay(api);
      if (name === 'play' && g.step === 'play') {
        if (g.picking != null) { g.timeUp = true; api.setTimer('grace', GRACE_MS); api.sfx('end'); return; } // the open guess still counts
        return endRound(api, false);
      }
      if (name === 'grace' && g.step === 'play') { g.picking = null; return endRound(api, false); }
      if (name === 'sum') return finish(api);
    },

    // Public (the leader can see it). Never a bowl word before the summary, except the word just guessed.
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, deck: g.deck || null };
      if (g.step === 'write') {
        v.endAt = api.timerEnd('write');
        v.writers = api.others.map(function (p) { return p.id; });
        v.done = v.writers.filter(function (id) { return !!g.entries[id]; });
        v.active = api.activeIds();
        return v;
      }
      v.n = W(g);
      v.r = g.r;
      v.secs = api.secs(ROUND_SECS);
      v.bowl = g.bowlInfo || null;
      if (g.step === 'intro') { v.endAt = api.timerEnd('intro'); v.prev = prevView(g); }
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = api.timerEnd('play');
        v.dots = dots(g);
        v.got = gotIn(g, g.r);
        v.picking = g.picking != null;
        v.timeUp = !!g.timeUp;
        v.seq = g.seq || 0;
        if (g.lastGot && g.results[g.r][g.lastGot.i] != null) {
          var lw = g.words[g.lastGot.i];
          v.lastGot = { w: { en: lw.en, zh: lw.zh, py: lw.py }, who: g.lastGot.who };
        }
      }
      if (g.step === 'summary') {
        v.endAt = api.timerEnd('sum');
        v.table = table(g);
        v.bonus = g.bonus.slice();
        v.points = api.points();
        v.prev = prevView(g);
      }
      return v;
    },

    // Private to one phone. Writers see only their own word before play; only the leader sees the live word.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, deck: g.deck || null };
      if (g.step === 'write') {
        v.endAt = api.timerEnd('write');
        v.left = writersLeft(api).length;
        if (isL) {
          if (!g.deck) { v.decks = api.decks.map(function (d) { return { id: d.id, name: d.name, color: d.color, n: d.words.length }; }); v.buzz = 'cat'; }
        } else {
          v.mine = g.entries[pid] ? plain(g.entries[pid]) : null;
          if (!v.mine) {
            v.buzz = 'write';
            v.rejected = g.reject[pid] || 0;
            if (g.sugg[pid]) v.sugg = { text: g.sugg[pid].w.en || g.sugg[pid].w.zh, zh: g.sugg[pid].w.en ? g.sugg[pid].w.zh : '', n: g.sugg[pid].n };
          }
        }
        return v;
      }
      v.n = W(g);
      v.r = g.r;
      v.secs = api.secs(ROUND_SECS);
      if (!isL) v.myWords = (g.words || []).filter(function (w) { return w.by.indexOf(pid) >= 0; }).length;
      if (g.step === 'intro') {
        v.endAt = api.timerEnd('intro');
        v.prev = prevView(g);
        if (isL) { v.canUndo = !!(g.prev && g.stacks[g.prev.r].length); v.buzz = 'intro' + g.r; }
      }
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = api.timerEnd('play');
        v.dots = dots(g);
        v.got = gotIn(g, g.r);
        v.timeUp = !!g.timeUp;
        v.seq = g.seq || 0;
        if (isL) {
          var ci = g.picking != null ? g.picking : g.queue[0];
          v.word = ci != null && g.words[ci] ? { en: g.words[ci].en, zh: g.words[ci].zh, py: g.words[ci].py } : null;
          v.picking = g.picking != null;
          if (v.picking) { v.others = api.others.map(function (p) { return p.id; }); v.buzz = 'pick' + g.seq; }
          v.canUndo = g.stacks[g.r].length > 0;
          v.left = g.queue.length;
        } else {
          v.picking = g.picking != null;
          if (g.lastGot && g.results[g.r][g.lastGot.i] != null) {
            var lw = g.words[g.lastGot.i];
            v.lastGot = { w: { en: lw.en, zh: lw.zh, py: lw.py }, who: g.lastGot.who };
          }
        }
      }
      if (g.step === 'summary') {
        v.endAt = api.timerEnd('sum');
        v.table = table(g);
        var pts = api.points();
        v.myPts = pts[pid] || 0;
        if (isL) v.canUndo = !!(g.prev && g.stacks[g.prev.r].length);
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-threeways host-game">';
      var L = R.esc(R.leaderName());
      var lid = R.view.leader ? R.view.leader.id : null;
      if (v.step === 'write') {
        h += '<div class="tw-bowl" aria-hidden="true">🥣</div>' +
          ('<div class="hg-big"><span aria-hidden="true">✍️</span> ' + PD.L('Write 1 secret word for the bowl!', '写一个秘密词放进碗里！') + '</div>') +
          R.cue('🤫', 'Only you see it', '只有你能看', 'hg-line') +
          '<div class="hg-row">' + R.timer(v.endAt, { big: true, tick: true }) +
          '<div class="hg-count"><span aria-hidden="true">🥣</span> ' + PD.L('Words in: ', '已放：') + '<b>' + v.done.length + '</b> / ' + v.writers.filter(function (id) { return v.active.indexOf(id) >= 0; }).length + '</div></div>' +
          '<div class="av-row">' + v.writers.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm') +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '…') + '</span></div>';
          }).join('') + '</div>' +
          '<div class="hg-line muted">' + (v.deck ? '🗂️ <b>' + PDR.zhSpan(R.esc(PD.t(v.deck.name))) + '</b>'
            : '🗂️ ' + PD.L(L + ' picks a category', L + '选类别')) + '</div>';
      } else if (v.step === 'intro' || v.step === 'count') {
        var RD = ROUNDS[v.r];
        if (v.step === 'intro' && v.prev) {
          var P = ROUNDS[v.prev.r];
          h += '<div class="tw-prev' + (v.prev.cleared ? ' clear' : '') + '">' + PD.L('Round ' + P.n + ': ', '第' + P.n + '轮：') + v.prev.got + ' / ' + v.prev.n + ' ✅' +
            (v.prev.cleared ? ' · 🎉 ' + PD.L('All clear!', '全部猜完！') + ' +' + BONUS + ' ' + L : '') + (v.prev.fouls ? ' · 🚫 ' + v.prev.fouls : '') + '</div>';
        } else if (v.step === 'intro' && v.bowl) {
          h += '<div class="tw-prev" aria-label="' + PD.L('The bowl has ' + v.n + ' words: ' + v.bowl.mine + ' from the family, ' + v.bowl.deck + ' from the deck', '碗里有' + v.n + '个词：家人写的' + v.bowl.mine + '个，词库' + v.bowl.deck + '个') + '">🥣 ' + v.n + ' · ✍️ ' + v.bowl.mine + PD.L(' from the family', '个家人写的') + ' · 🎴 ' + v.bowl.deck +
            (v.bowl.dupes ? ' · 👯 ' + v.bowl.dupes : '') + '</div>';
        }
        h += '<div class="tw-roundlbl">' + PD.L('Round', '第' + RD.n + '轮') + '</div>';
        if (v.step === 'count') h += '<div class="hg-count-in">' + R.countIn(v.endAt) + '</div>';
        else h += '<div class="tw-roundnum">' + RD.n + '</div>';
        h += '<div class="tw-name"><span aria-hidden="true">' + RICON[v.r] + '</span> ' + PDR.zhSpan(R.esc(PD.lang === 'zh' ? RD.name.zh : RD.name.en.toUpperCase())) + '</div>' +
          '<div class="card tw-rule">' + R.bi(noPy(RD.rule), 'l') + '</div>';
        if (v.step === 'intro') {
          h += '<div class="tw-actor" aria-label="' + PD.L(L + ' gives the clues', L + '给提示') + '">' + (lid ? R.av(lid, 'm') : '') + '<span>🗣️ ' + L + '</span></div>' +
            '<div class="hg-line" aria-label="' + PD.L(v.n + ' words, ' + (v.secs || 40) + ' seconds, each guess +' + RD.pts + ' to the leader and the guesser, all ' + v.n + ': +' + BONUS + ' bonus', v.n + '个词，' + (v.secs || 40) + '秒，每猜对一个主持人和猜的人各+' + RD.pts + '，全部猜完再+' + BONUS) + '">🥣 ' + v.n + ' · ⏱️ ' + (v.secs || 40) + PD.L(' s', '秒') + ' · ✅ +' + RD.pts + ' / +' + RD.pts + ' · 🎉 +' + BONUS + '</div>' +
            '<div class="hg-line muted"><span aria-label="' + PD.L('Starting in', '马上开始') + '">⏱️</span> ' + R.timer(v.endAt) + '</div>';
        }
      } else if (v.step === 'play') {
        var RP = ROUNDS[v.r];
        h += '<div class="tw-play">' +
          '<div class="tw-head"><span class="tw-tag">R' + RP.n + '</span><span class="tw-hname"><span aria-hidden="true">' + RICON[v.r] + '</span> ' + PDR.zhSpan(R.esc(PD.t(RP.name))) + '</span></div>' +
          '<div class="hg-line">' + PDR.zhSpan(R.esc(PD.t(RP.rule))) + '</div>' +
          '<div class="tw-mid"><div class="tw-actor big">' + (lid ? R.av(lid, 'l', { bob: true }) : '') + '<span>' + L + '</span></div>' +
          '<div class="tw-host-timer">' + R.timer(v.endAt, { big: true, tick: true }) + '</div></div>' +
          '<div class="tw-dots">' + v.dots.map(function (d) { return '<span class="tw-dot' + (d === 'y' ? ' on' : d === 'f' ? ' foul' : '') + '"></span>'; }).join('') + '</div>' +
          '<div class="tw-gotn">✓ ' + v.got + ' / ' + v.n + '</div>';
        if (v.picking) h += '<div class="tw-last pick">🙋 ' + (v.timeUp ? '⏰ ' : '') + PD.L(L + ' is picking who guessed', L + '在选谁猜对了') + '</div>';
        else if (v.lastGot) h += '<div class="tw-last got pop" data-seq="' + v.seq + '">✓ ' + PDR.zhSpan(R.esc(PD.t(v.lastGot.w))) + ' · ' + R.av(v.lastGot.who, 's', { bob: false }) + R.esc(R.name(v.lastGot.who)) + '</div>';
        else h += ('<div class="tw-last">🙋 ' + PD.L('Shout!', '大声猜！') + '</div>');
        h += '</div>';
      } else if (v.step === 'summary') {
        h += ('<div class="hg-big"><span aria-hidden="true">🥣</span> ' + PD.L('Three ways', '三种猜法') + '</div>') + tableHtml(v.table, R, true) +
          '<div class="hg-line muted"><span aria-label="' + PD.L('Scores in', '马上看分数') + '">🏆 ⏱️</span> ' + R.timer(v.endAt) + '</div>';
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-threeways phone-game">';
      var Ln = R.esc(v.leaderName);
      if (v.step === 'write') {
        if (v.leader) {
          if (v.decks) h += R.cue('🗂️', 'Pick a category', '选一个类别', 'ph-task') + R.deckGrid(v.decks, 'cat');
          else h += R.locked('🗂️ ' + PDR.zhSpan(R.esc(PD.t(v.deck.name))) + ' ✓', (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！'))) +
            ('<div class="muted center" aria-label="' + PD.L('You give the clues. Don\'t peek at anyone\'s phone!', '你来给提示。别偷看别人的手机！') + '">🗣️ ' + PD.L('You give clues · 🙈', '你给提示 · 🙈') + '</div>');
        } else if (v.mine) {
          h += R.locked(PD.L('Locked in ✓', '已放进碗里'), '🥣 <b>' + PDR.zhSpan(R.esc(PD.t(v.mine))) + '</b>') +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + ' · 🤫</div>';
        } else {
          var key = 'tw' + (v.sugg ? v.sugg.n : 0);
          var msg = R.ui.msg || (v.rejected ? PD.L('Try another word 🙂', '换个词吧 🙂') : '');
          h += R.mascot('shh', 'mascot xs') + R.cue('✍️', 'Write 1 secret word', '写一个秘密词', 'ph-task') +
            '<form class="tw-form" data-form="g:write"><input name="v" class="name-in" data-keep="' + key + '" maxlength="' + MAX_CHARS + '" autocomplete="off" enterkeyhint="done" placeholder="' + PD.L('Grandma\'s dumplings', '奶奶包的饺子') + '" aria-label="' + PD.L('Your secret word', '你的秘密词') + '"' +
            (v.sugg ? ' value="' + R.esc(PD.lang === 'zh' && v.sugg.zh ? v.sugg.zh : v.sugg.text) + '"' : '') + '>' +
            '<div class="count-small"><span data-count-for="' + key + '">0</span> / ' + MAX_CHARS + '</div><div class="form-msg" role="status">' + R.esc(msg) + '</div>' +
            ('<button type="submit" class="btn gold wide">🥣 ' + PD.L('Lock it in', '放进碗里') + '</button></form>') +
            R.gbtn('🎲 ' + (v.sugg ? PD.L('Pick another', '换一个') : PD.L('Pick one for me', '帮我选一个')), 'suggest', '', 'ghost wide') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        }
      } else if (v.step === 'intro') {
        var RD = ROUNDS[v.r];
        var prev = v.prev ? '<div class="tw-prev sm' + (v.prev.cleared ? ' clear' : '') + '">' + PD.L('Round ' + (v.prev.r + 1) + ': ', '第' + (v.prev.r + 1) + '轮：') + v.prev.got + ' / ' + v.prev.n + ' ✅' + (v.prev.cleared ? ' · ' + PD.L('All clear!', '全部猜完！') + ' 🎉' : '') + '</div>' : '';
        if (v.leader) {
          h += prev + '<div class="ph-task"><span class="cue-i" aria-hidden="true">' + RICON[v.r] + '</span> ' + PD.L('Round ' + RD.n + ': ' + R.esc(RD.name.en), '<span lang="zh-Hans">第' + RD.n + '轮：' + R.esc(RD.name.zh) + '</span>') + '</div>' +
            '<div class="card">' + R.bi(noPy(RD.rule), 'm') + '</div>' +
            '<div class="muted center" aria-label="' + PD.L(v.n + ' words, ' + (v.secs || 40) + ' seconds, +' + RD.pts + ' to you and the guesser', v.n + '个词，' + (v.secs || 40) + '秒，你和猜对的人各+' + RD.pts) + '">🥣 ' + v.n + ' · ⏱️ ' + (v.secs || 40) + PD.L(' s', '秒') + ' · ✅ +' + RD.pts + '</div>' +
            R.gbtn(('▶ ' + PD.L('Start', '开始')), 'start', '', 'primary wide tall') +
            (v.canUndo ? R.gbtn(('↶ ' + PD.L('Oops, undo', '撤销')), 'undo', '', 'ghost wide', ' aria-label="' + PD.L('Oops, undo the last Got it (round ' + (v.prev.r + 1) + ')', '撤销上一个“猜对了”（第' + (v.prev.r + 1) + '轮）') + '"') : '') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += prev + '<div class="ph-task"><span class="cue-i" aria-hidden="true">' + RICON[v.r] + '</span> ' + PD.L('Round ' + RD.n + ': ' + R.esc(RD.name.en), '<span lang="zh-Hans">第' + RD.n + '轮：' + R.esc(RD.name.zh) + '</span>') + '</div>' +
            (v.myWords ? ('<div class="card tw-note" aria-label="' + PD.L('Your word is in the bowl. You can still guess it!', '你的词在碗里。你也可以猜！') + '">🥣 ' + PD.L('Your word is in the bowl', '你的词在碗里，你也能猜') + '</div>') : '') + R.lookUp('▶ ' + Ln);
        }
      } else if (v.step === 'count') {
        h += '<div class="ph-count">' + R.countIn(v.endAt) + '</div><div class="ph-task center">' + (v.leader ? ('🗣️ ' + PD.L('Get ready!', '准备给提示')) : ('🙋 ' + PD.L('Get ready!', '准备猜'))) + '</div>';
      } else if (v.step === 'play') {
        var RP = ROUNDS[v.r];
        var dotsH = '<div class="tw-dots sm">' + v.dots.map(function (d) { return '<span class="tw-dot' + (d === 'y' ? ' on' : d === 'f' ? ' foul' : '') + '"></span>'; }).join('') + '</div>';
        var head = '<div class="tw-ph-head"><span class="tw-tag">R' + RP.n + '</span><span class="tw-ph-rule"><b>' + PDR.zhSpan(R.esc(PD.t(RP.name))) + '</b></span>' + R.timer(v.endAt, { tick: true }) + '</div>';
        if (v.leader) {
          if (v.picking) {
            h += head + R.cue('🙋', 'Who guessed it?', '谁猜对了？', 'ph-task') + (v.timeUp ? ('<div class="muted" aria-label="' + PD.L('Time\'s up! This guess still counts.', '时间到！这次仍然算分。') + '">⏰ ' + PD.L('Still counts', '仍然算分') + '</div>') : '') +
              '<div class="card tw-word-sm">' + R.bi(v.word, 'm') + '</div>' +
              R.choiceGrid(v.others, 'pick', { none: PD.L('Nobody (oops)', '没有人（点错了）') });
          } else {
            h += head + '<div class="muted tw-ph-sub">' + PDR.zhSpan(R.esc(PD.t(RP.rule))) + '</div>' + dotsH +
              '<div class="card tw-word" aria-live="polite">' + R.bi(v.word, 'xl') + '</div>' +
              '<div class="tw-btns">' + R.gbtn(('⏭ ' + PD.L('Skip', '跳过')), 'skip', '', 'ghost') + R.gbtn(('✅ ' + PD.L('Got it!', '猜对了')), 'got', '', 'jade tw-got') + '</div>' +
              '<div class="tw-fix">' + R.gbtn(('↶ ' + PD.L('Oops, undo', '撤销')), 'undo', '', 'ghost small', v.canUndo ? '' : ' disabled') + R.gbtn(('🚫 ' + PD.L('Foul', '犯规')), 'foul', '', 'ghost small') + '</div>';
          }
        } else {
          h += head + R.cue('🙋', 'Shout your guesses!', '大声猜！', 'ph-task center') + dotsH +
            '<div class="tw-ph-got">✓ ' + v.got + ' / ' + v.n + '</div>' +
            (v.picking ? '<div class="muted center">🙋 ' + PD.L(Ln + ' is picking who guessed', Ln + '在选谁猜对了') + '</div>' :
              v.lastGot ? '<div class="card tw-last-ph" data-seq="' + v.seq + '">✓ ' + PDR.zhSpan(R.esc(PD.t(v.lastGot.w))) + ' · ' + R.esc(R.name(v.lastGot.who)) + '</div>' : '') +
            (v.myWords ? ('<div class="muted center">🥣 ' + PD.L('Your word is in the bowl', '你的词在碗里，你也能猜') + '</div>') : '');
        }
      } else if (v.step === 'summary') {
        h += R.cue('🥣', 'Three ways done!', '三种猜法结束', 'ph-task') +
          R.ptsBig(v.myPts, 'center') + tableHtml(v.table, R, false);
        if (v.leader) {
          if (v.canUndo) h += R.gbtn(('↶ ' + PD.L('Oops, undo', '撤销')), 'undo', '', 'ghost wide', ' aria-label="' + PD.L('Oops, undo the last Got it (round 3)', '撤销上一个“猜对了”（第3轮）') + '"');
          h += R.gbtn(('🏆 ' + PD.L('Scores', '看分数')), 'end', '', 'gold wide');
        } else h += R.lookUp('');
      }
      return h + '</div>';
    },

    css: [
      '.rg-threeways .tw-bowl{font-size:clamp(56px,10vh,110px);line-height:1}',
      '.rg-threeways .tw-roundlbl{font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--ink-soft);font-size:var(--host-body)}',
      '.rg-threeways .tw-roundnum{font:700 clamp(90px,18vh,200px) var(--font-head);color:var(--red);line-height:1}',
      '.rg-threeways .tw-name{font:700 var(--host-title) var(--font-head);line-height:1.1}',
      '.rg-threeways .tw-py{font-size:var(--host-body);font-weight:600;color:var(--ink-soft)}',
      '.rg-threeways .tw-rule{padding:18px 28px;max-width:1100px}',
      '.rg-threeways .tw-prev{font:700 var(--host-name) var(--font-head);background:var(--surface);border-radius:var(--radius-pill);padding:8px 24px;box-shadow:var(--shadow-sm)}',
      '.rg-threeways .tw-prev.clear{background:var(--gold);color:var(--ink)}',
      '.rg-threeways .tw-prev.sm{font-size:18px;padding:6px 14px;text-align:center}',
      '.rg-threeways .tw-actor{display:flex;align-items:center;gap:12px;font-weight:800;font-size:var(--host-body)}',
      '.rg-threeways .tw-actor.big{flex-direction:column;font-size:var(--host-name)}',
      '.rg-threeways .tw-play{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%}',
      '.rg-threeways .tw-head{display:flex;align-items:center;gap:14px}',
      '.rg-threeways .tw-tag{font-weight:800;color:var(--on-strong);background:var(--jade-btn);border-radius:var(--radius-pill);padding:6px 14px;white-space:nowrap}',
      '.rg-threeways .tw-hname{font:700 var(--host-title) var(--font-head)}',
      '.rg-threeways .tw-mid{display:flex;align-items:center;justify-content:center;gap:clamp(24px,6vw,90px);flex-wrap:wrap}',
      '.rg-threeways .tw-host-timer .rtimer{font-size:clamp(80px,16vh,180px);min-width:2.2em;height:2.2em}',
      '.rg-threeways .tw-dots{display:flex;justify-content:center;gap:16px}',
      '.rg-threeways .tw-dot{width:34px;height:34px;border-radius:50%;border:4px solid var(--red);background:var(--surface)}',
      '.rg-threeways .tw-dot.on{background:var(--gold);border-color:var(--gold-dark)}',
      '.rg-threeways .tw-dot.foul{background:var(--line);border-color:var(--ink-soft)}',
      '.rg-threeways .tw-dots.sm{gap:10px}',
      '.rg-threeways .tw-dots.sm .tw-dot{width:20px;height:20px;border-width:3px}',
      '.rg-threeways .tw-gotn{font:900 clamp(40px,7vh,90px) var(--font-head);color:var(--good-text)}',
      '.rg-threeways .tw-last{font:700 var(--host-name) var(--font-head);padding:8px 24px;border-radius:var(--radius);display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center}',
      '.rg-threeways .tw-last.got{background:var(--good-bg);color:var(--good-text)}',
      '.rg-threeways .tw-last.got .av{font-size:3px !important}',
      '.rg-threeways .tw-last.pick{background:var(--butter)}',
      '.rg-threeways .tw-form{display:flex;flex-direction:column;gap:8px}',
      '.rg-threeways .tw-note{text-align:center;font-weight:700}',
      '.rg-threeways .tw-ph-head{display:flex;align-items:center;gap:10px;justify-content:space-between}',
      '.rg-threeways .tw-ph-rule{flex:1;min-width:0;font-size:17px;line-height:1.2}',
      '.rg-threeways .tw-ph-sub{text-align:center;font-size:15px}',
      '.rg-threeways .tw-word{display:flex;align-items:center;justify-content:center;min-height:180px;text-align:center;padding:16px 10px;overflow:hidden}',
      '.rg-threeways .tw-word .en{font-size:var(--phone-word);line-height:1.1;overflow-wrap:anywhere}',
      '.rg-threeways .tw-word-sm{text-align:center;overflow-wrap:anywhere}',
      '.rg-threeways .tw-btns{display:flex;gap:12px}',
      '.rg-threeways .tw-btns .btn{flex:1;min-height:76px;font-size:21px}',
      '.rg-threeways .tw-btns .btn.tw-got{flex:2}',
      '.rg-threeways .tw-fix{display:flex;gap:10px}',
      '.rg-threeways .tw-fix .btn{flex:1;min-height:56px}',
      '.rg-threeways .tw-fix .btn[disabled]{opacity:var(--off-opacity,.4)}',
      '.rg-threeways .tw-ph-got{font:900 34px var(--font-head);text-align:center;color:var(--good-text)}',
      '.rg-threeways .tw-last-ph{text-align:center;font-weight:800;background:var(--good-bg);color:var(--good-text);overflow-wrap:anywhere}',
      '.rg-threeways table.tw-table{width:100%;max-width:1100px;border-collapse:collapse;table-layout:fixed;background:var(--surface);border-radius:var(--radius);overflow:hidden}',
      '.rg-threeways .tw-table th,.rg-threeways .tw-table td{padding:8px 6px;border-bottom:1px solid var(--line)}',
      '.rg-threeways .tw-table th{font-size:13px}',
      '.rg-threeways .tw-table td.w{text-align:left;overflow-wrap:anywhere}',
      '.rg-threeways .tw-table td.w small{display:block;color:var(--ink-soft);font-weight:600}',
      '.rg-threeways .tw-table th.c,.rg-threeways .tw-table td.c{width:44px;text-align:center;font-weight:900;font-size:20px}',
      '.rg-threeways .tw-y{color:var(--good-text)}.rg-threeways .tw-n{color:var(--red-dark)}.rg-threeways .tw-f{color:var(--ink-soft)}',
      '.host .rg-threeways .tw-table{font-size:var(--host-body)}',
      '.host .rg-threeways .tw-table th{font-size:calc(var(--host-body) * .7)}',
      '.host .rg-threeways .tw-table th.c,.host .rg-threeways .tw-table td.c{width:12%;font-size:var(--host-name)}'
    ].join('\n')
  });

  function tableHtml(rows, R, host) {
    var head = '<thead><tr><th style="text-align:left">' + PD.L('Word', '词') + '</th><th class="c">' + PD.L(host ? 'Describe' : '1', '描述') + '</th><th class="c">' + PD.L(host ? 'One word' : '2', '一词') + '</th><th class="c">' + PD.L(host ? 'Act' : '3', '表演') + '</th></tr></thead>';
    var body = (rows || []).map(function (row) {
      var w = row.w;
      var main = PD.t(w);
      var sub = '';
      var by = row.by.length ? '✍ ' + row.by.map(function (id) { return R.esc(R.name(id)); }).join(' & ') : '🎴 ' + PD.L('deck', '词库');
      return '<tr><td class="w"><b>' + R.esc(main) + '</b><small>' + sub + (sub ? ' · ' : '') + by + '</small></td>' +
        row.r.map(function (x) { return x === 'y' ? '<td class="c tw-y">✓</td>' : x === 'f' ? '<td class="c tw-f" title="' + PD.L('foul', '犯规') + '">🚫</td>' : '<td class="c tw-n">✗</td>'; }).join('') + '</tr>';
    }).join('');
    return '<table class="tw-table">' + head + '<tbody>' + body + '</tbody></table>';
  }
})(typeof window !== 'undefined' ? window : globalThis);
