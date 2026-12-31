/* Act it out 比划猜词 — game room version (speed charades, Heads Up "Act It Out" style).
   The leader acts; the word shows ONLY on the leader's phone. The host screen shows the timer, category,
   words-done count, skips/fouls left and the actor's avatar, plus each word right after it is guessed —
   never the live word. Other phones show "Watch NAME and shout your guess!" and the count.
   Got it → guesser picker on the leader's phone (other players + Nobody, which goes back to the word).
   +1 actor and +1 guesser per word. Skip ×3 and Foul ×3 discard the word with no points.
   Oops undoes the last Got it (points come off; the word stays out, since the room already saw it).
   The clock keeps running while the picker is open; if time runs out then, the pick still counts. */
(function (root) {
  'use strict';
  var PDR = root.PDR;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'charades';
  var PLAY_SECS = 90 /* × the Extended setting */, MAX_SKIPS = 3, MAX_FOULS = 3;
  var PICK_MS = 30000, READY_MS = 30000, COUNT_MS = 3000, GRACE_MS = 20000, RECAP_MS = 45000, DEBOUNCE = 350, BATCH = 40;
  var FALLBACK = {
    id: 'mixed', name: { en: 'Mixed', zh: '大杂烩', py: 'dà záhuì' }, color: '#e23b2e',
    words: [
      { en: 'Swimming', zh: '游泳', py: 'yóuyǒng' }, { en: 'Cooking', zh: '做饭', py: 'zuò fàn' },
      { en: 'Monkey', zh: '猴子', py: 'hóuzi' }, { en: 'Dragon dance', zh: '舞龙', py: 'wǔ lóng' },
      { en: 'Chopsticks', zh: '筷子', py: 'kuàizi' }, { en: 'Basketball', zh: '篮球', py: 'lánqiú' }
    ]
  };

  function clean(w) { return { en: w.en, zh: w.zh || '', py: w.py || '' }; }
  function deckById(api, id) {
    var d = null;
    (api.decks || []).forEach(function (x) { if (x.id === id) d = x; });
    return d;
  }
  function chooseDeck(api, id) {
    var g = api.g;
    if (g.step !== 'category') return;
    var decks = (api.decks || []).filter(function (x) { return x && x.words && x.words.length; });
    var d = deckById(api, id);
    if (!d || !d.words || !d.words.length) d = decks.length ? decks[Math.floor(Math.random() * decks.length)] : FALLBACK;
    api.clearTimer('pick');
    g.deck = { id: d.id, name: d.name, color: d.color };
    g.words = api.draw(d.words, 'deck:' + d.id, BATCH).map(clean);
    if (!g.words.length) g.words = d.words.slice(0, BATCH).map(clean);
    g.cur = 0;
    g.results = [];      // {i, kind:'got'|'skip'|'foul', by?, undone?}
    g.gotStack = [];     // indexes into results that Oops can still undo
    g.skipsLeft = MAX_SKIPS;
    g.foulsLeft = MAX_FOULS;
    g.picking = false;
    g.timeUp = false;
    g.seq = 0;
    g.step = 'ready';
    api.setTimer('ready', READY_MS); // a leader who doesn't notice their phone can't stall the room
    api.sfx('tap');
  }
  function playSecs(api) { return api.secs ? api.secs(PLAY_SECS) : PLAY_SECS; }
  function beginCount(api) {
    var g = api.g;
    if (g.step !== 'ready') return;
    api.clearTimer('ready');
    g.step = 'count';
    api.setTimer('go', COUNT_MS);
    api.sfx('tick');
  }
  function current(g) { return g.words && g.words[g.cur] ? g.words[g.cur] : null; }
  function moreWords(api) {
    var g = api.g;
    var d = deckById(api, g.deck.id) || FALLBACK;
    var extra = api.draw(d.words, 'deck:' + d.id, BATCH).map(clean);
    if (!extra.length) extra = d.words.slice().sort(function () { return Math.random() - 0.5; }).map(clean);
    var last = g.words[g.words.length - 1];
    if (extra.length > 1 && last && extra[0].en === last.en) extra.push(extra.shift()); // never the same word twice in a row
    g.words = g.words.concat(extra);
  }
  function nextWord(api) {
    var g = api.g;
    g.cur++;
    if (g.cur >= g.words.length - 2) moreWords(api);
  }
  function gotCount(g) { return (g.results || []).filter(function (r) { return r.kind === 'got' && !r.undone; }).length; }
  function lastGot(g) {
    for (var i = (g.results || []).length - 1; i >= 0; i--) {
      var r = g.results[i];
      if (r.kind === 'got' && !r.undone) return { w: g.words[r.i], by: r.by, n: i };
    }
    return null;
  }
  function list(g) {
    return (g.results || []).map(function (r) { return { w: g.words[r.i], kind: r.undone ? 'undone' : r.kind, by: r.undone ? null : (r.by || null) }; });
  }
  function bounce(api, v) {
    // true = ignore this tap: a double tap within DEBOUNCE, or a tap from a screen that is out of date
    var g = api.g, t = api.now();
    if (v !== '' && v != null && String(v) !== String(g.seq)) return true;
    if (g.lastTap && t - g.lastTap < DEBOUNCE) return true;
    g.lastTap = t;
    return false;
  }
  function toRecap(api, buzzer) {
    var g = api.g;
    if (g.step !== 'play') return;
    api.clearTimer('play');
    api.clearTimer('grace');
    g.picking = false;
    g.step = 'recap';
    g.buzzer = buzzer ? current(g) : null; // the word on screen at the buzzer doesn't count
    api.setTimer('recap', RECAP_MS);
    api.sfx('end');
  }
  function resolvePick(api, who) {
    var g = api.g;
    if (g.step !== 'play' || !g.picking) return;
    g.picking = false;
    api.clearTimer('grace');
    if (who) {
      g.results.push({ i: g.cur, kind: 'got', by: who });
      g.gotStack.push(g.results.length - 1);
      api.award(api.leader.id, 1);
      api.award(who, 1);
      api.sfx('good');
      g.seq++;
      if (g.timeUp) return toRecap(api, false);
      nextWord(api);
    } else {
      g.seq++;
      if (g.timeUp) return toRecap(api, true);
    }
    g.lastTap = api.now(); // a stray tap right after the picker closes is ignored
  }
  function undoLast(api) {
    var g = api.g;
    while (g.gotStack.length) {
      var r = g.results[g.gotStack.pop()];
      if (!r || r.kind !== 'got' || r.undone) continue;
      r.undone = true;
      api.award(api.leader.id, -1);
      api.award(r.by, -1);
      g.seq++;
      api.sfx('skip');
      return true;
    }
    return false;
  }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    api.clearTimer('recap');
    var n = gotCount(g);
    var L = api.leader.name;
    var lines = [{ text: { en: L + ' acted out ' + n + ' word' + (n === 1 ? '' : 's') + (g.deck ? ' (' + g.deck.name.en + ')' : ''), zh: L + '表演了' + n + '个词' + (g.deck ? '（' + (g.deck.name.zh || g.deck.name.en) + '）' : '') }, pts: n ? '+' + n + ' ' + L : '' }];
    var tally = {}, order = [];
    (g.results || []).forEach(function (r) {
      if (r.kind !== 'got' || r.undone) return;
      if (!tally[r.by]) { tally[r.by] = 0; order.push(r.by); }
      tally[r.by]++;
    });
    order.sort(function (a, b) { return tally[b] - tally[a]; }).forEach(function (id) {
      lines.push({ text: { en: api.name(id) + ' guessed ' + tally[id] + ' word' + (tally[id] === 1 ? '' : 's'), zh: api.name(id) + '猜对了' + tally[id] + '个词' }, pts: '+' + tally[id] + ' ' + api.name(id) });
    });
    var fouls = (g.results || []).filter(function (r) { return r.kind === 'foul'; }).length;
    if (fouls) lines.push({ text: { en: fouls + (fouls === 1 ? ' foul (talked or said the word)' : ' fouls (talked or said the word)'), zh: fouls + '次犯规（说话或说出了词）' }, pts: { en: 'no points', zh: '没有分' } });
    api.finish({ title: n ? { en: n + ' word' + (n === 1 ? '' : 's') + ' acted out!', zh: '表演了' + n + '个词！' } : { en: 'Time\'s up!', zh: '时间到！' }, lines: lines });
  }

  // ---------- Classic charades 经典比划: one title or phrase per turn ----------
  // Steps cready → ccount → cplay → creveal. The title goes ONLY to the actor's phone until creveal.
  // The host shows the category, the word count the actor taps, the gesture cheat sheet and the timer.
  // Got it → picker (others + Nobody, which goes back to acting) → +2 actor, +2 guesser. Time out = 0.
  // One free "Skip, new title" per turn: in cready, or in the first 20 s of cplay (then the clock starts over).
  // Foul (talked, mouthed, pointed, wrote it in the air) asks once, then ends the turn with no points.
  var C_SECS = 120 /* × the Extended setting */, C_PTS = 2, C_SKIP_MS = 20000, C_READY_MS = 45000;
  var CSTEPS = { cready: 1, ccount: 1, cplay: 1, creveal: 1 };
  var C_FALLBACK = [{ id: 'phrase', name: { en: 'Everyday phrases', zh: '日常短语', py: 'rìcháng duǎnyǔ' }, color: '#1f7ac2', icon: '💬',
    sign: { en: 'Draw quote marks in the air', zh: '在空中比划引号' },
    items: [{ en: 'Make dumplings', zh: '包饺子', py: 'bāo jiǎozi' }, { en: 'Fly a kite', zh: '放风筝', py: 'fàng fēngzheng' }, { en: 'Brush your teeth', zh: '刷牙', py: 'shuā yá' }] }];
  function pcats(api) {
    var d = (api.data && api.data.phrases) || (root.PD && root.PD.data && root.PD.data.phrases) || [];
    d = d.filter(function (c) { return c && c.items && c.items.length; });
    return d.length ? d : C_FALLBACK;
  }
  function pcatById(api, id) { var out = null; pcats(api).forEach(function (c) { if (c.id === id) out = c; }); return out; }
  function cSecs(api) { return api.secs ? api.secs(C_SECS) : C_SECS; }
  function cleanP(it) { var o = { en: it.en, zh: it.zh || '', py: it.py || '' }; if (it.mean) o.mean = it.mean; return o; }
  function countEn(s) { return String(s || '').replace(/[^A-Za-z0-9'\- ]+/g, ' ').trim().split(/\s+/).filter(Boolean).length; }
  function countZh(s) { return (String(s || '').match(/[\u3400-\u9fff]/g) || []).length; }
  function drawPhrase(api, cat, prev) {
    var got = api.draw(cat.items, 'phrases:' + cat.id, 2) || [];
    var it = got[0];
    if (it && prev && it.en === prev.en && got[1]) it = got[1];
    if (!it) it = cat.items[Math.floor(Math.random() * cat.items.length)];
    return cleanP(it);
  }
  function chooseClassic(api, id) {
    var g = api.g;
    if (g.step !== 'category') return;
    var list = pcats(api);
    var cat = pcatById(api, id) || list[Math.floor(Math.random() * list.length)];
    api.clearTimer('pick');
    g.mode = 'classic';
    g.c = { cat: { id: cat.id, name: cat.name, color: cat.color, icon: cat.icon || '', sign: cat.sign || null },
      phrase: drawPhrase(api, cat, null), skipUsed: false, wc: 0, picking: false, timeUp: false, foulAsk: false, outcome: null, undone: false, playStart: 0 };
    g.seq = 0;
    g.lastTap = 0;
    g.step = 'cready';
    api.setTimer('ready', C_READY_MS);
    api.sfx('tap');
  }
  function cBeginCount(api) {
    var g = api.g;
    if (g.step !== 'cready') return;
    api.clearTimer('ready');
    g.step = 'ccount';
    api.setTimer('go', COUNT_MS);
    api.sfx('tick');
  }
  function cSkipOpen(api) {
    var g = api.g, c = g.c;
    if (!c || c.skipUsed) return false;
    if (g.step === 'cready') return true;
    return g.step === 'cplay' && !c.picking && !c.timeUp && api.now() - c.playStart <= C_SKIP_MS;
  }
  function cSkip(api) {
    var g = api.g, c = g.c;
    if (!cSkipOpen(api)) return;
    var cat = pcatById(api, c.cat.id) || pcats(api)[0];
    c.skipUsed = true;
    c.phrase = drawPhrase(api, cat, c.phrase);
    c.wc = 0;
    c.foulAsk = false;
    g.seq++;
    if (g.step === 'cplay') { api.clearTimer('play'); g.step = 'cready'; } // read the new title, then a fresh clock
    api.setTimer('ready', C_READY_MS);
    api.sfx('skip');
  }
  function cReveal(api, out) {
    var g = api.g;
    if (g.step !== 'cplay') return;
    api.clearTimer('play');
    api.clearTimer('grace');
    g.c.picking = false;
    g.c.foulAsk = false;
    g.c.outcome = out;
    g.step = 'creveal';
    g.seq++;
    api.setTimer('recap', RECAP_MS);
    api.sfx(out.kind === 'got' ? 'good' : 'end');
  }
  function cResolve(api, who) {
    var g = api.g, c = g.c;
    if (g.step !== 'cplay' || !c.picking) return;
    c.picking = false;
    api.clearTimer('grace');
    if (who) {
      api.award(api.leader.id, C_PTS);
      api.award(who, C_PTS);
      return cReveal(api, { kind: 'got', by: who });
    }
    g.seq++;
    if (c.timeUp) return cReveal(api, { kind: 'timeout' });
    g.lastTap = api.now();
  }
  function cUndo(api) {
    var c = api.g.c;
    if (!c.outcome || c.outcome.kind !== 'got' || c.undone) return;
    c.undone = true;
    api.award(api.leader.id, -C_PTS);
    api.award(c.outcome.by, -C_PTS);
    api.g.seq++;
    api.sfx('skip');
  }
  function cFinish(api) {
    var g = api.g, c = g.c;
    if (g.finished) return;
    g.finished = true;
    api.clearTimer('recap');
    var L = api.leader.name, t = '"' + c.phrase.en + '"', tz = '“' + (c.phrase.zh || c.phrase.en) + '”', o = c.outcome || { kind: 'timeout' }, lines = [];
    var none = { en: 'no points', zh: '没有分' };
    if (o.kind === 'got' && !c.undone) {
      lines.push({ text: { en: L + ' acted out ' + t, zh: L + '表演了' + tz }, pts: '+' + C_PTS + ' ' + L });
      lines.push({ text: { en: api.name(o.by) + ' got it', zh: api.name(o.by) + '猜对了' }, pts: '+' + C_PTS + ' ' + api.name(o.by) });
    } else if (o.kind === 'got') lines.push({ text: { en: t + ': undone', zh: tz + '：已撤销' }, pts: none });
    else if (o.kind === 'foul') lines.push({ text: { en: 'Foul on ' + t + ' (talked or pointed)', zh: tz + '犯规（说话或用手指了）' }, pts: none });
    else lines.push({ text: { en: 'Nobody got ' + t + ' in time', zh: '没人及时猜出' + tz }, pts: none });
    api.finish({ title: o.kind === 'got' && !c.undone ? { en: 'On the nose!', zh: '猜对了！' } : { en: 'Classic charades', zh: '经典比划' }, lines: lines });
  }
  function classicAct(api, pid, a, v) {
    var g = api.g, c = g.c;
    if (a === 'start' && g.step === 'cready' && (pid === api.leader.id || (api.isVip && api.isVip(pid)))) return cBeginCount(api);
    if (pid !== api.leader.id) return;
    v = v == null ? '' : String(v);
    if (g.step === 'cready') { if (a === 'cskip' && !bounce(api, v)) cSkip(api); return; }
    if (g.step === 'cplay') {
      if (a === 'wc' && !c.picking && !c.timeUp) {
        var n = parseInt(v, 10);
        if (!(n >= 1 && n <= 8)) return;
        c.wc = c.wc === n ? 0 : n;
        return;
      }
      if (a === 'got' && !c.picking && !c.timeUp) {
        if (bounce(api, v)) return;
        c.picking = true;
        c.foulAsk = false;
        g.seq++;
        api.sfx('tap');
        return;
      }
      if (a === 'who' && c.picking) {
        var okWho = v === 'none' || api.others.some(function (p) { return p.id === v; });
        if (!okWho || bounce(api, '')) return;
        return cResolve(api, v === 'none' ? null : v);
      }
      if (a === 'cskip' && !c.picking && !c.timeUp) { if (!bounce(api, v)) cSkip(api); return; }
      if (a === 'foul' && !c.picking && !c.timeUp) { if (!bounce(api, v)) { c.foulAsk = true; g.seq++; } return; }
      if (a === 'foulno') { c.foulAsk = false; g.seq++; return; }
      if (a === 'foulyes' && c.foulAsk && !c.picking && !c.timeUp) { if (!bounce(api, '')) cReveal(api, { kind: 'foul' }); return; }
      return;
    }
    if (g.step === 'creveal') {
      if (a === 'undo') { if (!bounce(api, '')) cUndo(api); return; }
      if (a === 'done') return cFinish(api);
    }
  }
  function classicTimer(api, name) {
    var g = api.g, c = g.c;
    if (name === 'ready' && g.step === 'cready') return cBeginCount(api);
    if (name === 'go' && g.step === 'ccount') {
      g.step = 'cplay';
      c.playStart = api.now();
      api.setTimer('play', cSecs(api) * 1000);
      api.sfx('good');
      return;
    }
    if (name === 'play' && g.step === 'cplay') {
      if (c.picking) { c.timeUp = true; api.setTimer('grace', GRACE_MS); api.sfx('end'); return; }
      return cReveal(api, { kind: 'timeout' });
    }
    if (name === 'grace' && g.step === 'cplay' && c.picking) return cResolve(api, null);
    if (name === 'recap' && g.step === 'creveal') return cFinish(api);
  }
  // Public. NEVER the title before creveal.
  function classicHostView(api) {
    var g = api.g, c = g.c;
    var v = { step: g.step, mode: 'classic', cat: c.cat, actor: api.leader.id, csecs: cSecs(api), wc: c.wc, seq: g.seq };
    if (g.step === 'cready') { v.endAt = api.timerEnd('ready'); v.skipUsed = c.skipUsed; }
    if (g.step === 'ccount') v.endAt = api.timerEnd('go');
    if (g.step === 'cplay') { v.endAt = c.timeUp ? null : api.timerEnd('play'); v.timeUp = !!c.timeUp; v.picking = !!c.picking; }
    if (g.step === 'creveal') { v.phrase = c.phrase; v.outcome = c.outcome; v.undone = !!c.undone; v.endAt = api.timerEnd('recap'); }
    return v;
  }
  function classicPhoneView(api, pid) {
    var g = api.g, c = g.c, isL = pid === api.leader.id;
    var v = { step: g.step, mode: 'classic', leader: isL, leaderName: api.leader.name, cat: c.cat, csecs: cSecs(api), wc: c.wc, seq: g.seq };
    if (g.step === 'cready') {
      v.endAt = api.timerEnd('ready');
      if (isL) v.buzz = 'cready' + (c.skipUsed ? '2' : '');
      else if (api.isVip && api.isVip(pid)) v.vip = true;
    }
    if (g.step === 'ccount') v.endAt = api.timerEnd('go');
    if (g.step === 'cplay') { v.endAt = c.timeUp ? null : api.timerEnd('play'); v.timeUp = !!c.timeUp; v.picking = !!c.picking; }
    if (isL && g.step !== 'creveal') {
      v.phrase = c.phrase;
      v.nEn = countEn(c.phrase.en);
      v.nZh = countZh(c.phrase.zh);
      v.skipOpen = cSkipOpen(api);
      if (g.step === 'cplay') {
        v.skipEnd = c.playStart + C_SKIP_MS;
        v.foulAsk = !!c.foulAsk;
        if (c.picking) v.others = api.others.map(function (p) { return p.id; });
      }
    }
    if (g.step === 'creveal') {
      v.phrase = c.phrase; v.outcome = c.outcome; v.undone = !!c.undone; v.endAt = api.timerEnd('recap');
      if (isL) v.canUndo = !!(c.outcome && c.outcome.kind === 'got' && !c.undone);
    }
    return v;
  }
  // ---- classic render pieces ----
  function signs() {
    var S = root.PD && root.PD.data && root.PD.data.charadesSigns;
    return S || { cats: [], moves: [], dont: [] };
  }
  function cCatChip(cat, R) {
    if (!cat) return '';
    return '<span class="ch-cat" style="background:' + R.esc(cat.color || '#b8261b') + '">' + (cat.icon || '') + ' ' + PDR.zhSpan(R.esc(PD.t(cat.name))) + '</span>';
  }
  function cSignLine(cat, R) {
    if (!cat || !cat.sign) return '';
    return '<div class="cc-sign">' + PD.L('Category sign: ' + R.esc(cat.sign.en), '<span lang="zh-Hans">类别手势：' + R.esc(cat.sign.zh || cat.sign.en) + '</span>') + '</div>';
  }
  function cSheet(R, cat, compact) {
    var S = signs();
    function cell(r, me) {
      return '<div class="cc-cell' + (me ? ' me' : '') + '"><span class="ic">' + r.icon + '</span><span>' + (r.name ? '<b>' + PDR.zhSpan(R.esc(PD.t(r.name))) + '</b> ' : '') +
        PDR.zhSpan(R.esc(PD.t(r))) + '</span></div>';
    }
    return '<div class="cc-sheet' + (compact ? ' compact' : '') + '">' +
      ('<div class="cc-h">' + PD.L('Category signals', '类别手势') + '</div><div class="cc-grid cats">') + (S.cats || []).map(function (r) { return cell(r, !!(cat && cat.icon && r.icon === cat.icon)); }).join('') + '</div>' +
      ('<div class="cc-h">' + PD.L('Hand signals', '手势') + '</div><div class="cc-grid">') + (S.moves || []).map(function (r) { return cell(r); }).join('') + '</div>' +
      ('<div class="cc-h">' + PD.L('Not allowed', '不允许') + '</div><div class="cc-grid">') + (S.dont || []).map(function (r) { return cell(r); }).join('') + '</div></div>';
  }
  function cWc(n, R) {
    if (!n) return '<span class="cc-wcn muted">' + PD.L('? words', '几个词？') + '</span>';
    return '<span class="cc-wcn">' + (n >= 8 ? PD.L('8+ words', '8个以上') : PD.L(n + (n === 1 ? ' word' : ' words'), n + '个词')) + '</span>';
  }
  function cPhraseCard(p, R, size) {
    if (!p) return '';
    return '<div class="card ch-word">' + R.bi(p, size || 'xl') + (p.mean && PD.lang !== 'zh' ? '<div class="cc-mean">Means: ' + R.esc(p.mean) + '</div>' : '') + '</div>';
  }
  function cOutcomeHead(v) {
    var o = v.outcome || { kind: 'timeout' };
    if (o.kind === 'got') return v.undone ? ('↶ ' + PD.L('Undone', '已撤销')) : ('👃 ' + PD.L('On the nose!', '猜对了！'));
    if (o.kind === 'foul') return ('🚫 ' + PD.L('Foul', '犯规'));
    return ('⏰ ' + PD.L('Time\'s up!', '时间到'));
  }
  function cOutcomeLine(v, R) {
    var o = v.outcome || {};
    if (o.kind === 'got' && !v.undone) return '<div class="ch-last">' + PD.L(R.esc(R.name(o.by)) + ' got it!', R.esc(R.name(o.by)) + '猜对了！') + ' <small>+' + C_PTS + ' ' + R.esc(R.name(o.by)) + ' · +' + C_PTS + ' ' + R.esc(R.leaderName()) + '</small></div>';
    return '<div class="hg-line muted">' + PD.L('0 · no points', '0 · 没有分') + '</div>';
  }
  function classicRenderHost(v, R) {
    var h = '<div class="rg-charades host-game cc-host">';
    var L = R.esc(R.leaderName());
    if (v.step === 'cready') {
      h += '<div class="cc-head">' + R.av(v.actor, 'm', { bob: true }) + cCatChip(v.cat, R) + '</div>' +
        '<div class="hg-big"><span aria-hidden="true">🙈</span> ' + PD.L('Only ' + L + ' sees the title!', '只有' + L + '能看到题目！') + '</div>' +
        (v.skipUsed ? ('<div class="hg-line">🔄 ' + PD.L('New title', '换了新题目') + '</div>') : '') + cSignLine(v.cat, R) + cSheet(R, v.cat) +
        '<div class="hg-line" aria-label="' + PD.L(v.csecs + ' seconds, guessed in time: +' + C_PTS + ' to ' + L + ' and to whoever gets it', v.csecs + '秒，及时猜对：' + L + '和猜对的人各+' + C_PTS) + '">⏱️ ' + v.csecs + PD.L(' s', '秒') + ' · ✅ +' + C_PTS + ' / +' + C_PTS + '</div>' +
        R.readyClock(v.endAt, { tick: true });
    } else if (v.step === 'ccount') {
      h += '<div class="hg-count-in">' + R.countIn(v.endAt) + '</div>' + R.cue('👀', 'Watch ' + L + '!', '看' + L + '表演！', 'hg-big') + cCatChip(v.cat, R);
    } else if (v.step === 'cplay') {
      h += '<div class="cc-head">' + cCatChip(v.cat, R) + cSignLine(v.cat, R) + '</div>' +
        '<div class="ch-host-mid"><div class="ch-actor">' + R.av(v.actor, 'l', { bob: true }) + '<div class="ch-act-n">' + L + '</div></div>' +
        '<div class="ch-host-timer">' + (v.timeUp ? '<span class="rtimer big low">0</span>' : R.timer(v.endAt, { big: true, tick: true })) + '</div>' +
        '<div class="cc-wcbig" data-seq="' + v.seq + '">' + cWc(v.wc, R) + '</div></div>' +
        (v.picking ? '<div class="ch-status pop" data-seq="' + v.seq + '">🙋 ' + PD.L(L + ' is picking who got it', L + '在选谁猜对了') + '</div>' :
          ('<div class="ch-status">🙋 ' + PD.L('Shout your guesses!', '大声猜！') + '</div>')) +
        (v.timeUp ? ('<div class="hg-line">⏰ ' + PD.L('Time\'s up! The pick still counts', '时间到！这次选择仍然算分') + '</div>') : '') + cSheet(R, v.cat, true);
    } else {
      h += '<div class="hg-big">' + cOutcomeHead(v) + '</div>' + cCatChip(v.cat, R) +
        cPhraseCard(v.phrase, R, 'xl') + cOutcomeLine(v, R) +
        '<div class="hg-line muted"><span aria-label="' + PD.L('Points next in', '马上看分数') + '">🏆 ⏱️</span> ' + R.timer(v.endAt) + '</div>';
    }
    return h + '</div>';
  }
  function classicRenderPhone(v, R) {
    var h = '<div class="rg-charades phone-game cc-phone' + (v.step === 'cplay' && v.leader ? ' ch-acting' : '') + '">';
    var L = R.esc(v.leaderName);
    if (v.step === 'cready') {
      if (v.leader) {
        h += R.mascot('shh', 'mascot xs') + R.cue('🙈', 'Only you! Act, no talking', '只有你能看到，不说话表演', 'ph-task') + cCatChip(v.cat, R) +
          cPhraseCard(v.phrase, R, 'xl') +
          '<div class="cc-counts">' + PD.L(v.nEn + (v.nEn === 1 ? ' word' : ' words'), '<span lang="zh-Hans">' + v.nZh + '个字</span>') + '</div>' +
          cSignLine(v.cat, R) + R.readyClock(v.endAt) + R.gbtn('▶ ' + PD.L('Start ' + v.csecs + 's', '开始 ' + v.csecs + '秒'), 'start', '', 'primary wide tall') +
          (v.skipOpen ? R.gbtn(('🔄 ' + PD.L('Skip, new one', '换一个')), 'cskip', v.seq, 'ghost wide', ' aria-label="' + PD.L('Don\'t know it? Skip, new one (1 free)', '不会？换一个（免费一次）') + '"') : '') + cSheet(R, v.cat, true);
      } else {
        h += R.cue('👀', 'Watch ' + L + ' and shout your guess!', '看' + L + '的手势，大声猜！', 'ph-task') + cCatChip(v.cat, R) +
          R.lookUp('🎭 ' + L + (v.endAt ? ' · ⏱️ ' + R.timer(v.endAt) : '')) +
          (v.vip ? R.gbtn('▶ ' + PD.L('Start for ' + L, '帮' + L + '开始'), 'start', '', 'ghost wide') : '');
      }
    } else if (v.step === 'ccount') {
      h += '<div class="ph-count">' + R.countIn(v.endAt) + '</div><div class="ph-task center">' + (v.leader ? ('✋ ' + PD.L('Category sign first!', '先比划类别！')) : '👀 ' + PD.L('Watch ' + L + '!', '看' + L + '表演！')) + '</div>' +
        (v.leader ? cPhraseCard(v.phrase, R, 'm') : '');
    } else if (v.step === 'cplay') {
      var top = '<div class="ch-top">' + (v.timeUp ? '<span class="rtimer low">0</span>' : R.timer(v.endAt, { tick: true })) + cWc(v.wc, R) + '</div>';
      if (v.leader && v.picking) {
        h += top + R.cue('🙋', 'Who got it?', '谁猜对了？', 'ph-task') + '<div class="muted">' + R.esc(PD.t(v.phrase)) + (v.timeUp ? ' · ⏰ ' + PD.L('still counts', '仍然算分') : ' · ⏱️') + '</div>' +
          R.choiceGrid(v.others, 'who', { none: PD.L('Nobody (back to acting)', '没有人（继续表演）') });
      } else if (v.leader && v.foulAsk) {
        h += top + R.cue('🚫', 'Foul? Turn ends, 0 points', '犯规？本轮结束，没有分', 'ph-task') +
          R.gbtn(('🚫 ' + PD.L('Yes, foul', '确定犯规')), 'foulyes', '', 'primary wide') + R.gbtn(('✕ ' + PD.L('Cancel', '取消')), 'foulno', '', 'ghost wide');
      } else if (v.leader) {
        h += top + ('<div class="ch-hint">' + PD.L('Act it out! No sounds!', '表演出来，不出声！') + '</div>') + cCatChip(v.cat, R) + cPhraseCard(v.phrase, R, 'l') +
          '<div class="ch-main">' + R.gbtn(('✓ ' + PD.L('On the nose! Got it', '猜对了')), 'got', v.seq, 'jade ch-gotbtn') + '</div>' +
          ('<div class="muted center" aria-label="' + PD.L('Tap the word count you showed; it goes on the big screen', '点你比划的词数，会显示在大屏幕上') + '">🔢 ' + PD.L('Words?', '几个词？') + '</div>') +
          '<div class="cc-wcrow">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return R.gbtn(n + (n === 8 ? '+' : ''), 'wc', n, v.wc === n ? 'jade' : 'ghost'); }).join('') + '</div>' +
          '<div class="cc-row2">' +
          (v.skipOpen ? R.gbtn(('⏭ ' + PD.L('Skip, new one', '换一个') + ' <small>') + R.timer(v.skipEnd) + '</small>', 'cskip', v.seq, 'ghost') : R.gbtn(('⏭ ' + PD.L('Skip used or over', '不能换了')), 'cskip', v.seq, 'ghost', ' disabled')) +
          R.gbtn(('🚫 ' + PD.L('Foul', '犯规')), 'foul', v.seq, 'ghost') + '</div>' + cSheet(R, v.cat, true);
      } else {
        h += top + R.cue('👀', 'Watch ' + L + ' and shout your guess!', '看' + L + '表演，大声猜！', 'ph-task center') + cCatChip(v.cat, R) +
          (v.picking ? '<div class="muted center">🙋 ' + PD.L(L + ' is picking who got it', L + '在选谁猜对了') + '</div>' : '') + R.lookUp('');
      }
    } else {
      h += '<div class="ph-task">' + cOutcomeHead(v) + '</div>' + cCatChip(v.cat, R) + cPhraseCard(v.phrase, R, 'l') + cOutcomeLine(v, R);
      if (v.leader) {
        h += R.gbtn(('🏆 ' + PD.L('See points', '看分数')), 'done', '', 'gold wide');
        if (v.canUndo) h += R.gbtn(('↶ ' + PD.L('Oops, undo', '撤销')), 'undo', '', 'ghost wide', ' aria-label="' + PD.L('Oops, wrong pick: undo', '选错了：撤销') + '"');
      } else h += R.lookUp('🏆 ⏱️ ' + R.timer(v.endAt));
    }
    return h + '</div>';
  }
  var C_CSS = [
    '.rg-charades .cc-head{display:flex;gap:18px;align-items:center;justify-content:center;flex-wrap:wrap}',
    '.rg-charades .cc-sign{font-weight:700;text-align:center}',
    '.rg-charades.host-game .cc-sign{font-size:var(--host-body)}',
    '.rg-charades .cc-sheet{background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:10px 14px;display:flex;flex-direction:column;gap:6px;width:100%;text-align:left}',
    '.rg-charades .cc-h{font-weight:800;color:var(--red-btn)}',
    '.rg-charades .cc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px 14px}',
    '.rg-charades .cc-cell{display:flex;gap:8px;align-items:flex-start;line-height:1.25}',
    '.rg-charades .cc-cell.me{background:var(--good-bg);border-radius:10px;padding:2px 6px}',
    '.rg-charades .cc-cell .ic{flex:0 0 1.4em;font-size:1.2em;text-align:center}',
    '.rg-charades .cc-cell .zh{display:block;color:var(--ink-soft);font-size:.85em}',
    '.rg-charades.host-game .cc-sheet{max-width:1200px;font-size:19px}',
    '.rg-charades.host-game .cc-sheet.compact{font-size:17px}',
    '.rg-charades.phone-game .cc-sheet{font-size:15px}',
    '.rg-charades.phone-game .cc-grid{grid-template-columns:1fr}',
    '.rg-charades .cc-wcbig .cc-wcn{font:900 clamp(40px,8vh,90px) var(--font-head);color:var(--good-text);display:block;text-align:center;line-height:1.05}',
    '.rg-charades .cc-wcbig .cc-wcn.muted{color:var(--ink-soft)}',
    '.rg-charades.phone-game .cc-wcn{font:800 20px var(--font-head)}',
    '.rg-charades .cc-mean{margin-top:8px;color:var(--ink-soft);font-weight:700}',
    '.rg-charades .cc-counts{text-align:center;font-weight:700}',
    '.rg-charades .cc-wcrow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
    '.rg-charades .cc-wcrow .btn{min-height:var(--tap);font-size:20px;padding:4px;touch-action:manipulation}',
    '.rg-charades .cc-row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.rg-charades .cc-row2 .btn{min-height:var(--tap);padding:6px 4px;font-size:15px;line-height:1.15;touch-action:manipulation;display:flex;flex-direction:column;align-items:center;justify-content:center}',
    '.rg-charades .cc-row2 .btn small{font-weight:600;font-size:12px}',
    '.rg-charades .ch-modes{display:grid;grid-template-columns:1fr;gap:8px}',
    '.rg-charades .ch-modes .btn{min-height:64px;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center}',
    '.rg-charades .ch-modes .btn small{font-weight:600;font-size:13px}'
  ].join('\n');

  // ---------- render pieces ----------
  function recapList(lst, buzzer, R) {
    var rows = (lst || []).map(function (r) {
      var ok = r.kind === 'got';
      var note = ok ? PD.L('guessed by ' + R.esc(R.name(r.by)), R.esc(R.name(r.by)) + '猜对') : r.kind === 'skip' ? PD.L('skipped', '跳过') : r.kind === 'foul' ? PD.L('foul, no points', '犯规') : PD.L('undone, no points', '已撤销');
      return '<li class="' + (ok ? 'ok' : 'no') + '"><span class="mk">' + (ok ? '✓' : '✗') + '</span>' + PDR.zhSpan(R.esc(PD.t(r.w))) + '<small class="ch-by">' + note + '</small></li>';
    });
    if (buzzer) rows.push('<li class="no buzz"><span class="mk">✗</span>' + PDR.zhSpan(R.esc(PD.t(buzzer))) + ('<small class="ch-by">' + PD.L('at the buzzer', '时间到') + '</small></li>'));
    return rows.length ? '<ul class="wlist ch-list">' + rows.join('') + '</ul>' : ('<div class="muted center">🤷 ' + PD.L('No words', '没有词') + '</div>');
  }
  function lastLine(last, R, seq) {
    if (!last || !last.w) return '';
    return '<div class="ch-last pop" data-seq="' + seq + '">✓ ' + PDR.zhSpan(R.esc(PD.t(last.w))) +
      ' <small>' + PD.L('guessed by ' + R.esc(R.name(last.by)), R.esc(R.name(last.by)) + '猜对') + '</small></div>';
  }
  function rulesRows(R) {
    return '<ul class="ch-rules">' +
      '<li><span class="ic" aria-hidden="true">🤐</span><span>' + PD.L('No sounds', '不出声') + '</span></li>' +
      '<li><span class="ic" aria-hidden="true">🚫</span><span>' + PD.L('No pointing', '不能指') + '</span></li>' +
      '<li><span class="ic" aria-hidden="true">⏭️</span><span>' + PD.L(MAX_SKIPS + ' skips', '跳过' + MAX_SKIPS + '次') + '</span></li>' +
      '</ul>';
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Act it out', zh: '比划猜词', py: 'bǐhua cāi cí' },
    blurb: { en: 'Speed round: act out as many words as you can in {t:90} seconds. Or classic charades: one title in {t:120} seconds. No talking!', zh: '快速比划：{t:90}秒内越多越好；或经典比划：{t:120}秒一个题目。不许说话！' }, // ×1.5 on Extended, filled by the shell
    color: '#e23b2e',
    minPlayers: 3,

    start: function (api) {
      api.g.step = 'category';
      api.g.mode = 'speed'; // Speed round unless the leader picks Classic charades
      api.setTimer('pick', PICK_MS);
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      if (g.finished) return;
      if (CSTEPS[g.step]) return classicAct(api, pid, a, v);
      if (a === 'start' && g.step === 'ready' && (pid === api.leader.id || (api.isVip && api.isVip(pid)))) return beginCount(api); // the VIP can start for a stuck actor
      if (pid !== api.leader.id) return; // otherwise only the actor drives this game
      v = v == null ? '' : String(v);
      if (g.step === 'category' && a === 'mode' && (v === 'speed' || v === 'classic')) {
        if (g.mode !== v) { g.mode = v; api.setTimer('pick', PICK_MS); api.sfx('tap'); } // switching gives the leader the full time again
        return;
      }
      if (a === 'pcat') return g.mode === 'classic' ? chooseClassic(api, v) : undefined;
      if (a === 'cat') return g.mode === 'classic' ? undefined : chooseDeck(api, v);
      if (g.step === 'play') {
        if (a === 'got' && !g.picking && !g.timeUp) {
          if (bounce(api, v)) return;
          g.picking = true;
          g.seq++;
          api.sfx('tap');
          return;
        }
        if (a === 'who' && g.picking) {
          var okWho = v === 'none' || api.others.some(function (p) { return p.id === v; }); // the actor can't pick themself
          if (!okWho || bounce(api, '')) return;
          return resolvePick(api, v === 'none' ? null : v);
        }
        if (a === 'skip' && !g.picking && !g.timeUp && g.skipsLeft > 0) {
          if (bounce(api, v)) return;
          g.skipsLeft--;
          g.results.push({ i: g.cur, kind: 'skip' });
          g.seq++;
          nextWord(api);
          api.sfx('skip');
          return;
        }
        if (a === 'foul' && !g.picking && !g.timeUp && g.foulsLeft > 0) {
          if (bounce(api, v)) return;
          g.foulsLeft--;
          g.results.push({ i: g.cur, kind: 'foul' });
          g.seq++;
          nextWord(api);
          api.sfx('skip');
          return;
        }
        if (a === 'undo' && !g.picking) {
          if (bounce(api, v)) return;
          undoLast(api);
          return;
        }
        return;
      }
      if (g.step === 'recap') {
        if (a === 'undo') { if (!bounce(api, v)) undoLast(api); return; }
        if (a === 'done') return finish(api);
      }
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (CSTEPS[g.step]) return classicTimer(api, name);
      if (name === 'pick') return g.mode === 'classic' ? chooseClassic(api, '') : chooseDeck(api, '');
      if (name === 'ready') return beginCount(api);
      if (name === 'go' && g.step === 'count') {
        g.step = 'play';
        api.setTimer('play', playSecs(api) * 1000);
        api.sfx('good');
        return;
      }
      if (name === 'play' && g.step === 'play') {
        if (g.picking) { // the open pick still counts; give the actor a little while to choose
          g.timeUp = true;
          api.setTimer('grace', GRACE_MS);
          api.sfx('end');
          return;
        }
        return toRecap(api, true);
      }
      if (name === 'grace' && g.step === 'play' && g.picking) return resolvePick(api, null);
      if (name === 'recap' && g.step === 'recap') return finish(api);
    },

    // Public. NEVER includes the live word or any upcoming word (the whole room sees this screen).
    hostView: function (api) {
      var g = api.g;
      if (CSTEPS[g.step]) return classicHostView(api);
      var v = { step: g.step, deck: g.deck || null, secs: playSecs(api), actor: api.leader.id };
      if (g.step === 'category') { v.endAt = api.timerEnd('pick'); v.mode = g.mode || 'speed'; }
      if (g.step === 'ready') v.endAt = api.timerEnd('ready');
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = g.timeUp ? null : api.timerEnd('play');
        v.timeUp = !!g.timeUp;
        v.got = gotCount(g);
        v.skipsLeft = g.skipsLeft;
        v.foulsLeft = g.foulsLeft;
        v.picking = !!g.picking;
        v.last = lastGot(g);
        v.seq = g.seq;
      }
      if (g.step === 'recap') {
        v.list = list(g);
        v.buzzer = g.buzzer || null;
        v.got = gotCount(g);
        v.endAt = api.timerEnd('recap');
      }
      return v;
    },

    // The word goes to the actor's phone only, and only during play.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      if (CSTEPS[g.step]) return classicPhoneView(api, pid);
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, deck: g.deck || null, secs: playSecs(api) };
      if (g.step === 'category') {
        v.endAt = api.timerEnd('pick');
        v.mode = g.mode || 'speed';
        if (isL) {
          v.csecs = cSecs(api);
          v.buzz = 'cat';
          if (v.mode === 'classic') {
            v.pcats = pcats(api).map(function (c) { return { id: c.id, name: { en: (c.icon ? c.icon + ' ' : '') + c.name.en, zh: c.name.zh, py: c.name.py }, color: c.color }; })
              .concat([{ id: 'any', name: { en: '🎲 Surprise me', zh: '随便来', py: 'suíbiàn lái' }, color: '#2a1410' }]);
          } else v.decks = (api.decks || []).map(function (d) { return { id: d.id, name: d.name, color: d.color, n: d.words.length }; });
        }
      }
      if (g.step === 'ready') {
        v.endAt = api.timerEnd('ready');
        if (isL) v.buzz = 'ready';
        else if (api.isVip && api.isVip(pid)) v.vip = true;
      }
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = g.timeUp ? null : api.timerEnd('play');
        v.timeUp = !!g.timeUp;
        v.got = gotCount(g);
        v.picking = !!g.picking;
        v.seq = g.seq;
        if (isL) {
          v.word = current(g);
          v.skipsLeft = g.skipsLeft;
          v.foulsLeft = g.foulsLeft;
          v.canUndo = g.gotStack.some(function (k) { var r = g.results[k]; return r && !r.undone; });
          if (g.picking) v.others = api.others.map(function (p) { return p.id; });
        } else {
          v.last = lastGot(g);
        }
      }
      if (g.step === 'recap') {
        v.list = list(g);
        v.buzzer = g.buzzer || null;
        v.got = gotCount(g);
        v.endAt = api.timerEnd('recap');
        if (isL) v.canUndo = g.gotStack.some(function (k) { var r = g.results[k]; return r && !r.undone; });
      }
      return v;
    },

    renderHost: function (v, R) {
      if (v.mode === 'classic' && CSTEPS[v.step]) return classicRenderHost(v, R);
      var h = '<div class="rg-charades host-game">';
      var L = R.esc(R.leaderName());
      var cat = v.deck ? '<span class="ch-cat">' + PDR.zhSpan(R.esc(PD.t(v.deck.name))) + '</span>' : '';
      if (v.step === 'category') {
        h += '<div class="ch-actor">' + R.av(v.actor, 'l', { bob: true }) + '</div>' +
          R.cue('🗂️', L + ' is picking a category', L + '在选类别', 'hg-big') +
          '<div class="hg-line">' + (v.mode === 'classic' ? ('🎭 ' + PD.L('Classic charades', '经典比划')) : ('⚡ ' + PD.L('Speed round', '快速比划'))) + '</div>' +
          '<div class="hg-line muted">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'ready') {
        h += '<div class="ch-actor">' + R.av(v.actor, 'l', { bob: true }) + '</div>' + cat +
          '<div class="hg-big"><span aria-hidden="true">🙈</span> ' + PD.L('Only ' + L + ' sees the word!', '只有' + L + '能看到词！') + '</div>' + rulesRows(R) +
          '<div class="hg-line" aria-label="' + PD.L(v.secs + ' seconds, +1 for ' + L + ' and +1 for whoever guesses', v.secs + '秒，' + L + '和猜对的人各+1') + '">⏱️ ' + v.secs + PD.L(' s', '秒') + ' · ✅ +1 / +1</div>' +
          R.readyClock(v.endAt, { tick: true, big: true });
      } else if (v.step === 'count') {
        h += '<div class="hg-count-in">' + R.countIn(v.endAt) + '</div>' + R.cue('👀', 'Watch ' + L + '!', '看' + L + '表演！', 'hg-big');
      } else if (v.step === 'play') {
        h += '<div class="ch-host-play">' +
          '<div class="ch-host-top">' + cat + '<span class="ch-left">⏭ ' + PD.L('Skips left ', '还能跳过') + v.skipsLeft + ' · 🚫 ' + v.foulsLeft + '</span></div>' +
          '<div class="ch-host-mid"><div class="ch-actor">' + R.av(v.actor, 'xl', { bob: true }) + '<div class="ch-act-n">' + L + '</div></div>' +
          '<div class="ch-host-timer">' + (v.timeUp ? '<span class="rtimer big low">0</span>' : R.timer(v.endAt, { big: true, tick: true })) + '</div>' +
          '<div class="ch-got" aria-label="' + PD.L(v.got + ' words', v.got + '个词') + '">✓ ' + v.got + '</div></div>' +
          (v.picking ? '<div class="ch-status pop" data-seq="' + v.seq + '">🙋 ' + PD.L(L + ' is picking who guessed it', L + '在选谁猜对了') + '</div>' :
            v.last ? lastLine(v.last, R, v.seq) : ('<div class="ch-status">🙋 ' + PD.L('Shout your guesses!', '大声猜！') + '</div>')) +
          (v.timeUp ? ('<div class="hg-line">⏰ ' + PD.L('Time\'s up! The pick still counts', '时间到！这次选择仍然算分') + '</div>') : ('<div class="hg-line muted">🤐 ' + PD.L('No sounds', '不许出声') + '</div>')) +
          '</div>';
      } else {
        h += '<div class="hg-big" aria-label="' + PD.L('Time\'s up! ' + v.got + ' acted out', '时间到！表演了' + v.got + '个') + '">⏰ ' + PD.L('Time\'s up!', '时间到！') + ' ✅ ' + v.got + '</div>' + recapList(v.list, v.buzzer, R) +
          R.cue('📋', L + ' checks the list', L + '检查清单', 'hg-line muted');
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      if (v.mode === 'classic' && CSTEPS[v.step]) return classicRenderPhone(v, R);
      var h = '<div class="rg-charades phone-game' + (v.step === 'play' && v.leader ? ' ch-acting' : '') + '">';
      var L = R.esc(v.leaderName);
      if (v.step === 'category') {
        if (v.leader) {
          var cl = v.mode === 'classic';
          h += R.cue('🎲', 'How do you want to play?', '选玩法', 'ph-task') + '<div class="ch-modes">' +
            R.gbtn((cl ? '' : '✓ ') + ('⚡ ' + PD.L('Speed round', '快速比划') + ' <small>⏱️ ') + v.secs + PD.L(' s', '秒') + ' · +1</small>', 'mode', 'speed', cl ? 'ghost' : 'gold', ' aria-label="' + PD.L('Speed round: ' + v.secs + ' seconds, as many words as you can, +1 each', '快速比划：' + v.secs + '秒，越多越好，每个+1') + '"') +
            R.gbtn((cl ? '✓ ' : '') + ('🎭 ' + PD.L('Classic charades', '经典比划') + ' <small>') + PD.L('1 title', '1个题目') + ' · ⏱️ ' + v.csecs + PD.L(' s', '秒') + ' · +2</small>', 'mode', 'classic', cl ? 'gold' : 'ghost', ' aria-label="' + PD.L('Classic charades: one title, ' + v.csecs + ' seconds, hand signals, +2 each', '经典比划：一个题目，' + v.csecs + '秒，用手势，各+2') + '"') + '</div>' +
            R.cue('🗂️', 'Pick a category', '选一个类别', 'ph-task') + (cl ? R.deckGrid(v.pcats, 'pcat') : R.deckGrid(v.decks, 'cat'));
        }
        else h += R.lookUp('🗂️ ' + PD.L(L + ' is picking a category', L + '在选类别'));
      } else if (v.step === 'ready') {
        if (v.leader) {
          h += R.mascot('shh', 'mascot xs') + R.cue('🎭', 'You act!', '你来表演', 'ph-task') + R.cue('🙈', 'Only you see it', '只有你能看到', 'muted') + rulesRows(R) +
            '<div class="muted center" aria-label="' + PD.L(v.secs + ' seconds, +1 for you and +1 for whoever guesses', v.secs + '秒，你和猜对的人各+1') + '">⏱️ ' + v.secs + PD.L(' s', '秒') + ' · ✅ +1 / +1</div>' + R.readyClock(v.endAt) + R.gbtn(('▶ ' + PD.L('Start', '开始')), 'start', '', 'primary wide tall');
        } else {
          h += R.cue('👀', 'Watch ' + L + ' and shout your guess!', '看' + L + '表演，大声猜！', 'ph-task') + R.lookUp('🎭 ' + L + (v.endAt ? ' · ⏱️ ' + R.timer(v.endAt) : '')) +
            (v.vip ? R.gbtn('▶ ' + PD.L('Start for ' + L, '帮' + L + '开始'), 'start', '', 'ghost wide') : '');
        }
      } else if (v.step === 'count') {
        h += '<div class="ph-count">' + R.countIn(v.endAt) + '</div><div class="ph-task center">' + (v.leader ? ('🎭 ' + PD.L('Get ready! 🤐', '准备表演！')) : '👀 ' + PD.L('Watch ' + L + '!', '看' + L + '表演！')) + '</div>';
      } else if (v.step === 'play') {
        var top = '<div class="ch-top">' + (v.timeUp ? '<span class="rtimer low">0</span>' : R.timer(v.endAt, { tick: true })) + '<span class="ch-n">✓ ' + v.got + '</span></div>';
        if (v.leader && v.picking) {
          h += top + ('<div class="ph-task">' + PD.L('Who guessed it?', '谁猜对了？') + '<br><small>') + R.esc(v.word ? PD.t(v.word) : '') + (v.timeUp ? PD.L(' · time\'s up, this pick still counts', ' · 时间到，这次选择仍然算分') : PD.L(' · the clock is still running', ' · 计时还在走')) + '</small></div>' +
            R.choiceGrid(v.others, 'who', { none: PD.L('Nobody (back to the word)', '没有人（回到这个词）') });
        } else if (v.leader) {
          h += top + ('<div class="ch-hint">' + PD.L('Act it out! No sounds!', '表演出来，不出声！') + '</div>') +
            '<div class="card ch-word" aria-live="polite" data-seq="' + v.seq + '">' + R.bi(v.word, 'xl') + '</div>' +
            '<div class="ch-main">' + R.gbtn(('✓ ' + PD.L('Got it', '猜对了')), 'got', v.seq, 'jade ch-gotbtn') + '</div>' +
            '<div class="ch-row">' +
            R.gbtn(('⏭ ' + PD.L('Skip', '跳过') + ' <small>') + v.skipsLeft + PD.L(' left', '次') + '</small>', 'skip', v.seq, 'ghost', v.skipsLeft > 0 ? '' : ' disabled') +
            R.gbtn(('🚫 ' + PD.L('Foul', '犯规') + ' <small>') + v.foulsLeft + PD.L(' left', '次') + '</small>', 'foul', v.seq, 'ghost', v.foulsLeft > 0 ? '' : ' disabled') +
            R.gbtn(('↶ ' + PD.L('Oops', '撤销')), 'undo', v.seq, 'ghost', v.canUndo ? '' : ' disabled') + '</div>';
        } else {
          h += top + R.cue('👀', 'Watch ' + L + ' and shout your guess!', '看' + L + '表演，大声猜！', 'ph-task center') +
            '<div class="card ch-count-card" aria-label="' + PD.L(v.got + ' words guessed', '猜对' + v.got + '个词') + '"><div class="ch-big">✓ ' + v.got + '</div></div>' +
            (v.picking ? '<div class="muted center">🙋 ' + PD.L(L + ' is picking who guessed it', L + '在选谁猜对了') + '</div>' : (v.last ? lastLine(v.last, R, v.seq) : '')) + R.lookUp('');
        }
      } else {
        h += '<div class="ph-task" aria-label="' + PD.L('Time\'s up! ' + v.got + ' acted out', '时间到！表演了' + v.got + '个') + '">⏰ ' + PD.L('Time\'s up!', '时间到！') + ' ✅ ' + v.got + '</div>';
        if (v.leader) { // buttons first, the list (often long) after
          h += R.gbtn(('🏆 ' + PD.L('See points', '看分数')), 'done', '', 'gold wide');
          if (v.canUndo) h += R.gbtn(('↶ ' + PD.L('Oops, undo', '撤销')), 'undo', '', 'ghost wide', ' aria-label="' + PD.L('Oops, undo the last Got it', '撤销上一个“猜对了”') + '"');
        } else h += R.lookUp('📋 ' + L + ' · ⏱️ ' + R.timer(v.endAt));
        h += recapList(v.list, v.buzzer, R);
      }
      return h + '</div>';
    },

    css: C_CSS + '\n' + [
      '.rg-charades .ch-cat{display:inline-block;padding:6px 16px;border-radius:var(--radius-pill);background:var(--red-btn);color:var(--on-strong);font-weight:800}',
      '.rg-charades .ch-actor{display:flex;flex-direction:column;align-items:center;gap:6px}',
      '.rg-charades .ch-act-n{font:700 var(--host-name) var(--font-head)}',
      '.rg-charades .ch-rules{list-style:none;margin:0 auto;padding:0;display:flex;flex-direction:column;gap:10px;max-width:900px;width:100%}',
      '.rg-charades .ch-rules li{display:flex;gap:12px;align-items:center;background:var(--surface);border-radius:var(--radius);padding:12px 14px;box-shadow:var(--shadow-sm);text-align:left;font-weight:700}',
      '.rg-charades .ch-rules .ic{flex:0 0 36px;font-size:26px;text-align:center}',
      '.rg-charades .ch-rules .zh{display:block;font-weight:600;color:var(--ink-soft);font-size:.85em;margin-top:2px}',
      '.rg-charades .ch-host-play{display:flex;flex-direction:column;align-items:center;gap:18px;width:100%}',
      '.rg-charades .ch-host-top{display:flex;gap:18px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:var(--host-body)}',
      '.rg-charades .ch-left{font-weight:700;color:var(--ink-soft)}',
      '.rg-charades .ch-host-mid{display:flex;gap:clamp(20px,5vw,72px);align-items:center;justify-content:center;flex-wrap:wrap}',
      '.rg-charades .ch-host-timer .rtimer{font-size:clamp(80px,16vh,180px);min-width:2.2em;height:2.2em}',
      '.rg-charades .ch-got{font:900 clamp(48px,9vh,110px) var(--font-head);color:var(--good-text);display:flex;flex-direction:column;align-items:center;line-height:1}',
      '.rg-charades .ch-got small{font-size:var(--host-body);color:var(--ink-soft);font-weight:700}',
      '.rg-charades .ch-status{font:700 clamp(26px,4.5vh,52px) var(--font-head);text-align:center}',
      '.rg-charades .ch-last{background:var(--good-bg);color:var(--good-text);border-radius:var(--radius);padding:8px 22px;font:700 clamp(26px,4.5vh,52px) var(--font-head);text-align:center}',
      '.rg-charades .ch-last small{font-size:.6em;color:var(--ink)}',
      '.rg-charades .ch-list .ch-by{flex-basis:100%;font-weight:600;color:var(--ink-soft)}',
      '.rg-charades.phone-game .ch-last{font-size:20px;padding:8px 12px}',
      '.rg-charades .ch-top{display:flex;justify-content:space-between;align-items:center;gap:12px}',
      '.rg-charades .ch-n{font:900 28px var(--font-head)}',
      '.rg-charades .ch-hint{font-weight:800;font-size:18px;text-align:center}',
      '.rg-charades .ch-word{text-align:center;padding:24px 12px}',
      '.rg-charades .ch-word .en{overflow-wrap:anywhere}',
      '.rg-charades .ch-main .btn{width:100%;min-height:76px;font-size:24px;touch-action:manipulation}',
      '.rg-charades .ch-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      '.rg-charades .ch-row .btn{min-height:var(--tap);padding:6px 4px;font-size:15px;line-height:1.15;touch-action:manipulation;display:flex;flex-direction:column;align-items:center;justify-content:center}',
      '.rg-charades .ch-row .btn small{font-weight:600;font-size:12px}',
      '.rg-charades .btn[disabled]{opacity:var(--off-opacity)}',
      '.rg-charades .ch-count-card{text-align:center}',
      '.rg-charades .ch-big{font:900 56px var(--font-head);color:var(--good-text)}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
