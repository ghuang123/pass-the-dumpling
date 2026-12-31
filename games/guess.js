/* Guess my answer 猜猜我 — game room version.
   3 questions about the leader per turn; everyone answers all 3.
   0. The leader picks how to play on their phone (12 s, then "One typed" by itself):
      All multiple choice / One typed (default) / All typed.
   1. At the same time, on their own phones: the leader secretly answers all 3 and every other player guesses
      all 3 ("What would NAME say?").
      - Multiple choice: 4 options; the leader also has "Something else 其他", which nobody can match.
      - Typed ("type it"): the leader types their own answer, the others type a guess (or tap "I don't know").
      60 s for everything (+20 s for each typed question, both × the timer setting); ends early when everyone is
      done; anyone who misses the timer abstains on the questions they didn't answer. The phone shell auto-sends
      typed text 1.5 s before the timer ends, so a late 'write' is accepted until the timer fires.
   2. Reveal on the host, one question at a time.
      - Multiple choice: option cards with counts only, then the true answer glows with the avatars of who
        matched, then "Tell the story!". +1 per match; leader +1 per match, up to +3 per question.
      - Typed: the leader's answer shows, then the guesses (identical guesses merge into one card). The leader
        marks each one "✓ close enough 差不多" or "✗" on their phone. Under 6 cards they turn over one at a time;
        6+ cards show as a grid with tap-to-mark. Exact same words start as ✓. +2 per guess marked ✓;
        leader +1 per person who got it, up to +3 per question. Then "Tell the story!".
   Answers never leave the host except to their owner, and nobody sees who matched before the reveal. */
(function (root) {
  'use strict';
  var PDR = root.PDR;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'guess';
  var QN = 3, OTHER = 4, ANSWER_SECS = 60, TYPED_EXTRA_SECS = 20, POLL_MS = 1000, COUNTS_MS = 4000, STORY_MS = 45000, NO_TRUTH_MS = 8000;
  var MODE_MS = 12000, MARK_MS = 150000, GRID_AT = 6, LEADER_CAP = 3, MC_PTS = 1, TYPED_PTS = 2, MAX_LEN = 40;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var OTHER_LABEL = { en: 'Something else', zh: '其他', py: 'qítā' };
  var MODES = [
    { id: 'mc', typed: 0, label: { en: 'All multiple choice', zh: '全部选择题', py: 'quánbù xuǎnzétí' }, sub: { en: 'Tap A, B, C or D', zh: '点选项' } },
    { id: 'one', typed: 1, label: { en: 'One typed', zh: '一题写答案', py: 'yì tí xiě dá\u2019àn' }, sub: { en: '2 pick + 1 type-it', zh: '两题选，一题写' } },
    { id: 'typed', typed: 3, label: { en: 'All typed', zh: '全部写答案', py: 'quánbù xiě dá\u2019àn' }, sub: { en: 'Type all 3, you judge ✓', zh: '三题都写，你来判' } }
  ];
  var DEFAULT_MODE = 'one';
  var FALLBACK = [
    { q: { en: 'What\'s my favorite dumpling filling?', zh: '我最喜欢什么馅的饺子？', py: 'Wǒ zuì xǐhuan shénme xiàn de jiǎozi?' },
      options: [{ en: 'Pork and cabbage', zh: '猪肉白菜', py: 'zhūròu báicài' }, { en: 'Shrimp', zh: '虾仁', py: 'xiārén' }, { en: 'Chive and egg', zh: '韭菜鸡蛋', py: 'jiǔcài jīdàn' }, { en: 'Veggie', zh: '素馅', py: 'sù xiàn' }] },
    { q: { en: 'What would I do on a free day?', zh: '如果我有一天空闲，我会做什么？', py: 'Rúguǒ wǒ yǒu yì tiān kòngxián, wǒ huì zuò shénme?' },
      options: [{ en: 'Sleep in', zh: '睡懒觉', py: 'shuì lǎnjiào' }, { en: 'Go hiking', zh: '去爬山', py: 'qù páshān' }, { en: 'Cook a big meal', zh: '做一顿大餐', py: 'zuò yí dùn dàcān' }, { en: 'Watch shows', zh: '看剧', py: 'kàn jù' }] },
    { q: { en: 'Which animal am I most like?', zh: '我最像哪种动物？', py: 'Wǒ zuì xiàng nǎ zhǒng dòngwù?' },
      options: [{ en: 'Cat', zh: '猫', py: 'māo' }, { en: 'Dog', zh: '狗', py: 'gǒu' }, { en: 'Panda', zh: '熊猫', py: 'xióngmāo' }, { en: 'Monkey', zh: '猴子', py: 'hóuzi' }] }
  ];
  var FALLBACK_TYPED = [
    { en: 'What\'s my go-to snack?', zh: '我最常吃的零食是什么？', py: 'Wǒ zuì cháng chī de língshí shì shénme?' },
    { en: 'Where did I want to live as a kid?', zh: '我小时候想住在哪里？', py: 'Wǒ xiǎoshíhou xiǎng zhù zài nǎlǐ?' },
    { en: 'What\'s my favorite drink?', zh: '我最喜欢喝什么？', py: 'Wǒ zuì xǐhuan hē shénme?' }
  ];

  function T(x) { return { en: String((x && x.en) || ''), zh: String((x && x.zh) || ''), py: String((x && x.py) || '') }; }
  function okQ(q) { return q && q.q && q.q.en && Array.isArray(q.options) && q.options.length >= 4; }
  function okT(q) { return q && q.en && q.zh; }
  function pickQs(api, n) {
    if (n <= 0) return [];
    var list = (api.data && Array.isArray(api.data.guess)) ? api.data.guess.filter(okQ) : [];
    if (list.length < n) list = FALLBACK;
    var qs = (api.draw(list, ID, n) || []).filter(okQ);
    for (var i = 0; qs.length < n && i < FALLBACK.length; i++) {
      if (!qs.some(function (q) { return q.q.en === FALLBACK[i].q.en; })) qs.push(FALLBACK[i]);
    }
    return qs.slice(0, n).map(function (q) { return { kind: 'mc', q: T(q.q), options: q.options.slice(0, 4).map(T) }; });
  }
  function pickTyped(api, n) {
    if (n <= 0) return [];
    var list = (api.data && Array.isArray(api.data.guessTyped)) ? api.data.guessTyped.filter(okT) : [];
    if (list.length < n) list = FALLBACK_TYPED;
    var qs = (api.draw(list, ID + ':typed', n) || []).filter(okT);
    for (var i = 0; qs.length < n && i < FALLBACK_TYPED.length; i++) {
      if (!qs.some(function (q) { return q.en === FALLBACK_TYPED[i].en; })) qs.push(FALLBACK_TYPED[i]);
    }
    return qs.slice(0, n).map(function (q) { return { kind: 'typed', q: T(q) }; });
  }
  function modeOf(id) { for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i]; return null; }

  // ---------- typed text helpers ----------
  // Compare typed text ignoring case, spaces, punctuation, tone marks and a leading the/a/an/my.
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* old engine */ }
    s = s.replace(/[\u3000\s]+/g, ' ').trim().replace(/^(the|a|an|my) /, '');
    return s.replace(/[\s\u3000.,!?;:'"`~\-_()\[\]{}\/\\|@#$%^&*+=<>\u3002\uff01\uff1f\uff0c\u3001\uff1b\uff1a\u201c\u201d\u2018\u2019\uff08\uff09\u300a\u300b\u2014\u2026\u00b7]+/g, '');
  }
  function tidy(s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return (Array.from ? Array.from(s) : s.split('')).slice(0, MAX_LEN).join('').trim();
  }
  function clean(s) { return !PDR.cleanText || PDR.cleanText(s); }

  function isLeader(api, pid) { return pid === api.leader.id; }
  function answersOf(api, pid) { var g = api.g; return isLeader(api, pid) ? g.lead : g.guesses[pid]; }
  function nextIdx(arr) { if (!arr) return QN; for (var i = 0; i < QN; i++) if (arr[i] == null) return i; return QN; }
  function doneAll(api, pid) { return nextIdx(answersOf(api, pid)) >= QN; }
  function answeredCount(api, pid) { var a = answersOf(api, pid) || []; return a.filter(function (x) { return x != null; }).length; }
  function allIn(api) {
    var act = api.activeIds();
    return act.length > 0 && act.every(function (id) { return doneAll(api, id); });
  }

  // ---------- steps ----------
  function beginAnswer(api, modeId) {
    var g = api.g;
    if (g.step !== 'mode') return;
    var m = modeOf(modeId) || modeOf(DEFAULT_MODE);
    api.clearTimer('mode');
    g.mode = m.id;
    // which questions are typed: none / one random slot / all
    var kinds = [], slot = Math.floor(Math.random() * QN);
    for (var i = 0; i < QN; i++) kinds.push(m.typed >= QN || (m.typed === 1 && i === slot) ? 'typed' : 'mc');
    var nT = kinds.filter(function (k) { return k === 'typed'; }).length;
    var mc = pickQs(api, QN - nT), ty = pickTyped(api, nT);
    g.qs = kinds.map(function (k) { return k === 'typed' ? ty.shift() : mc.shift(); });
    g.step = 'answer';
    api.setTimer('answer', (api.secs(ANSWER_SECS) + nT * api.secs(TYPED_EXTRA_SECS)) * 1000);
    api.setTimer('chk', POLL_MS);
    api.sfx('tap');
  }

  function groupTyped(api, i) {
    var g = api.g, groups = [], blanks = [], n = 0;
    api.others.forEach(function (p) {
      var a = (g.guesses[p.id] || [])[i];
      if (a == null || typeof a !== 'string') return;
      n++;
      if (!a) { blanks.push(p.id); return; }
      var key = norm(a) || a.toLowerCase();
      for (var j = 0; j < groups.length; j++) if (groups[j].key === key) { groups[j].who.push(p.id); return; }
      groups.push({ text: a, key: key, who: [p.id] });
    });
    return { groups: groups, blanks: blanks, n: n };
  }

  function tally(api) {
    var g = api.g;
    if (g.step !== 'answer') return;
    api.clearTimer('answer');
    api.clearTimer('chk');
    g.res = g.qs.map(function (q, i) {
      var truth = g.lead[i] == null ? null : g.lead[i];
      if (q.kind === 'typed') {
        var gr = groupTyped(api, i), tk = truth == null ? null : (norm(truth) || String(truth).toLowerCase());
        return {
          kind: 'typed', truth: truth, groups: gr.groups, blanks: gr.blanks, guessers: gr.n,
          marks: gr.groups.map(function (x) { return tk != null && x.key === tk ? true : null; }), // same words start as ✓
          at: 0, grid: gr.groups.length >= GRID_AT, matched: [], lpts: 0, skip: !gr.n && truth == null
        };
      }
      var counts = [0, 0, 0, 0], guessers = 0;
      api.others.forEach(function (p) {
        var a = (g.guesses[p.id] || [])[i];
        if (typeof a === 'number' && a >= 0 && a < 4) { counts[a]++; guessers++; }
      });
      var matched = truth == null || truth === OTHER ? [] : api.others.filter(function (p) { return (g.guesses[p.id] || [])[i] === truth; }).map(function (p) { return p.id; });
      return { kind: 'mc', counts: counts, guessers: guessers, truth: truth, matched: matched, lpts: Math.min(matched.length, LEADER_CAP), skip: !guessers && truth == null };
    });
    g.order = [];
    g.res.forEach(function (r, i) { if (!r.skip) g.order.push(i); });
    g.pos = 0;
    if (!g.order.length) return finish(api);
    showQ(api);
  }
  function showQ(api) {
    var g = api.g;
    g.qi = g.order[g.pos];
    var r = g.res[g.qi];
    if (r.kind === 'typed') {
      // Nothing to mark (leader didn't answer, or no real guesses): straight to the result.
      if (r.truth == null || !r.groups.length) return scoreTyped(api);
      g.step = 'mark';
      if (r.grid) r.at = r.groups.length;
      api.setTimer('mark', MARK_MS);
      api.sfx('reveal');
      return;
    }
    g.step = 'counts';
    api.setTimer('rev', COUNTS_MS);
    api.sfx('drum');
  }
  function showTruth(api) {
    var g = api.g;
    if (g.step !== 'counts') return;
    var r = g.res[g.qi];
    g.step = 'truth';
    if (!r.scored) {
      r.scored = true;
      r.matched.forEach(function (id) { api.award(id, MC_PTS); });
      if (r.lpts) api.award(api.leader.id, r.lpts);
    }
    api.setTimer('rev', r.truth == null ? NO_TRUTH_MS : STORY_MS);
    api.sfx(r.matched.length ? 'good' : 'reveal');
  }
  // Typed: ✓ cards score (unjudged = ✗). Leader +1 per person who got it, capped.
  function scoreTyped(api) {
    var g = api.g, r = g.res[g.qi];
    api.clearTimer('mark');
    if (!r.scored) {
      r.scored = true;
      var matched = [];
      if (r.truth != null) r.groups.forEach(function (x, j) { if (r.marks[j] === true) matched = matched.concat(x.who); });
      r.marks = r.marks.map(function (mk) { return mk === true; });
      r.at = r.groups.length;
      r.matched = matched;
      r.lpts = Math.min(matched.length, LEADER_CAP);
      matched.forEach(function (id) { api.award(id, TYPED_PTS); });
      if (r.lpts) api.award(api.leader.id, r.lpts);
    }
    g.step = 'truth';
    api.setTimer('rev', r.truth == null ? NO_TRUTH_MS : STORY_MS);
    api.sfx(r.matched.length ? 'good' : 'reveal');
  }
  function nextQ(api) {
    var g = api.g;
    if (g.step !== 'truth') return;
    api.clearTimer('rev');
    g.pos++;
    if (g.pos >= g.order.length) return finish(api);
    showQ(api);
  }
  function optLabel(q, a) { return a === OTHER ? OTHER_LABEL : ((q.options || [])[a] || { en: '?' }); }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    g.step = 'done';
    api.clearTimer('answer'); api.clearTimer('chk'); api.clearTimer('rev'); api.clearTimer('mark'); api.clearTimer('mode');
    var L = api.leader.name, lines = [], total = 0;
    (g.order || []).forEach(function (i) {
      var r = g.res[i], q = g.qs[i];
      total += r.matched.length;
      var typedA = q.kind === 'typed' ? '\u201c' + r.truth + '\u201d' : null;
      var said = r.truth == null ? L + ' didn\'t answer' : L + ': ' + (typedA || optLabel(q, r.truth).en);
      var saidZh = r.truth == null ? L + '没有作答' : L + '：' + (typedA || optLabel(q, r.truth).zh || optLabel(q, r.truth).en);
      var pts = [], per = q.kind === 'typed' ? TYPED_PTS : MC_PTS;
      if (r.matched.length) pts.push('+' + per + ' ' + r.matched.map(api.name).join(', '));
      if (r.lpts) pts.push('+' + r.lpts + ' ' + L);
      lines.push({ text: { en: 'Q' + (i + 1) + ' ' + q.q.en + ' ' + said + ' · ' + r.matched.length + (q.kind === 'typed' ? ' got it' : ' matched'),
        zh: '第' + (i + 1) + '题 ' + (q.q.zh || q.q.en) + ' ' + saidZh + ' · ' + r.matched.length + (q.kind === 'typed' ? '人猜对' : '人猜中') }, pts: pts.join(' · ') });
    });
    if (!lines.length) lines.push({ text: { en: 'No answers came in this time.', zh: '这次没人作答。' } });
    api.finish({ title: !(g.order || []).length ? { en: 'Guess my answer', zh: '猜猜我' } : (total ? { en: total + ' match' + (total === 1 ? '' : 'es') + ' for ' + L + '!', zh: L + '被猜中' + total + '次！' } : { en: 'Nobody guessed ' + L + '! 😮', zh: '没人猜中' + L + '！😮' }), lines: lines });
  }
  // Cards the host and the leader may see now (one by one: the judged ones + the current one).
  function visibleCards(r) {
    var n = r.grid ? r.groups.length : Math.min(r.groups.length, r.at + 1);
    return r.groups.slice(0, n).map(function (x, j) { return { text: x.text, who: x.who.slice(), mark: r.marks[j] == null ? null : r.marks[j] }; });
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Guess my answer', zh: '猜猜我', py: 'cāicai wǒ' },
    blurb: { en: '3 questions about you. You answer in secret, everyone guesses on their phone. Pick or type!', zh: '三个关于你的问题。你秘密作答，大家用手机猜。可以选，也可以写！' },
    color: '#7a4cc2',
    minPlayers: 3,
    // exported for tests
    norm: norm,
    modes: MODES,

    start: function (api) {
      var g = api.g;
      g.step = 'mode';
      g.mode = null;
      g.qs = [];
      g.lead = [null, null, null];
      g.guesses = {};
      g.rude = {};
      api.others.forEach(function (p) { g.guesses[p.id] = [null, null, null]; });
      api.setTimer('mode', MODE_MS);
    },

    // Someone dropped or sat out: if everyone still here has answered, reveal now (the 1 s poll is the backstop).
    onPlayers: function (api) { if (api.g.step === 'answer' && allIn(api)) tally(api); },

    act: function (api, pid, a, v) {
      var g = api.g;
      v = String(v == null ? '' : v);
      if (a === 'mode' && g.step === 'mode' && isLeader(api, pid)) { if (modeOf(v)) beginAnswer(api, v); return; }
      if (g.step === 'answer' && api.inGame(pid) && (a === 'ans' || a === 'write' || a === 'blank')) {
        var arr = answersOf(api, pid), cur = nextIdx(arr);
        if (!arr || cur >= QN) return;
        var q = g.qs[cur];
        if (a === 'ans') {
          // multiple choice: value is "questionIndex:option" so a double tap can never answer the next question
          var m = /^([0-2]):([0-4])$/.exec(v);
          if (!m || +m[1] !== cur || q.kind !== 'mc') return;   // stale, double tap, or a typed question
          var opt = +m[2];
          if (opt === OTHER && !isLeader(api, pid)) return;       // only the leader has "Something else"
          arr[cur] = opt;
        } else if (a === 'write') {
          // typed answer / guess (form text). Empty text is ignored: guessers tap "I don't know" instead.
          if (q.kind !== 'typed') return;
          var text = tidy(v);
          if (!text) return;
          if (!clean(text)) { g.rude[pid] = (g.rude[pid] || 0) + 1; return; }
          arr[cur] = text;
          g.rude[pid] = 0;
        } else {
          if (q.kind !== 'typed' || isLeader(api, pid) || v !== String(cur)) return;   // 'blank' = I don't know
          arr[cur] = '';
        }
        if (nextIdx(arr) >= QN) api.sfx('tap');
        if (allIn(api)) tally(api);
        return;
      }
      if (!isLeader(api, pid)) return;
      if (a === 'mark' && g.step === 'mark') {
        var mm = /^(\d+):(\d+):([yn])$/.exec(v), r = g.res[g.qi];
        if (!mm || +mm[1] !== g.qi) return;
        var gi = +mm[2], vis = r.grid ? r.groups.length : Math.min(r.groups.length, r.at + 1);
        if (gi >= vis) return;
        r.marks[gi] = mm[3] === 'y';
        if (!r.grid && gi === r.at) r.at++;
        api.sfx(mm[3] === 'y' ? 'good' : 'skip');
        return;
      }
      if (a === 'markdone' && g.step === 'mark' && v === String(g.qi)) {
        var rr = g.res[g.qi];
        if (rr.at < rr.groups.length) return;    // one by one: every card judged first
        return scoreTyped(api);
      }
      if (a === 'next' && g.step === 'truth' && v === String(g.qi)) return nextQ(api);
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'mode') return beginAnswer(api, DEFAULT_MODE);
      if (name === 'answer') return tally(api);
      if (name === 'chk' && g.step === 'answer') {
        // someone may have dropped while everyone else was done: disconnected players abstain
        if (allIn(api)) return tally(api);
        api.setTimer('chk', POLL_MS);
        return;
      }
      if (name === 'mark' && g.step === 'mark') return scoreTyped(api);   // unjudged cards count as ✗
      if (name === 'rev') {
        if (g.step === 'counts') return showTruth(api);
        if (g.step === 'truth') return nextQ(api);
      }
    },

    // Public. During answering: questions + who has finished (never what). Reveal: counts first,
    // then (truth step only) the true answer and who matched, for the current question only.
    // Typed: the leader's answer and the guess cards turned over so far (never the ones still to come).
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, n: QN };
      if (g.step === 'mode') v.endAt = api.timerEnd('mode');
      if (g.step === 'answer') {
        v.qs = g.qs;
        v.endAt = api.timerEnd('answer');
        v.expected = api.players.map(function (p) { return p.id; });
        v.active = api.activeIds();
        v.done = v.expected.filter(function (id) { return doneAll(api, id); });
        v.prog = {};
        v.expected.forEach(function (id) { v.prog[id] = answeredCount(api, id); });
      }
      if (g.step === 'counts' || g.step === 'truth' || g.step === 'mark') {
        var r = g.res[g.qi];
        v.qi = g.qi;
        v.pos = g.pos;
        v.of = g.order.length;
        v.q = g.qs[g.qi];
        v.kind = r.kind;
        v.guessers = r.guessers;
        if (r.kind === 'typed') {
          v.answer = r.truth;
          v.cards = visibleCards(r);
          v.total = r.groups.length;
          v.blanks = r.blanks.slice();
          v.grid = r.grid;
          v.endAt = api.timerEnd(g.step === 'mark' ? 'mark' : 'rev');
          if (g.step === 'truth') { v.matched = r.matched.slice(); v.lpts = r.lpts; v.last = g.pos >= g.order.length - 1; }
        } else {
          v.counts = r.counts.slice();
          v.endAt = api.timerEnd('rev');
          if (g.step === 'truth') {
            v.truth = r.truth;
            v.matched = r.matched.slice();
            v.lpts = r.lpts;
            v.last = g.pos >= g.order.length - 1;
          }
        }
      }
      return v;
    },

    // Private: this phone's own answers only (the leader also gets the public guess cards while marking).
    phoneView: function (api, pid) {
      var g = api.g, isL = isLeader(api, pid);
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, n: QN };
      if (g.step === 'mode') {
        v.endAt = api.timerEnd('mode');
        if (isL) { v.modes = MODES.map(function (m) { return { id: m.id, label: m.label, sub: m.sub }; }); v.def = DEFAULT_MODE; v.buzz = 'gsmode'; }
      }
      if (g.step === 'answer') {
        var mine = (answersOf(api, pid) || [null, null, null]).slice();
        var i = nextIdx(mine);
        v.endAt = api.timerEnd('answer');
        v.mine = mine;
        v.rude = g.rude[pid] || 0;
        if (i < QN) {
          v.qi = i;
          v.q = g.qs[i];
          v.buzz = 'answer';
        } else {
          v.locked = true;
          v.qs = g.qs.map(function (q) { return { kind: q.kind, q: q.q, options: q.options }; });
          v.waiting = api.activeIds().filter(function (id) { return !doneAll(api, id); });
        }
      }
      if (g.step === 'counts' || g.step === 'truth' || g.step === 'mark') {
        var r = g.res[g.qi], my = (answersOf(api, pid) || [])[g.qi];
        v.qi = g.qi;
        v.q = g.qs[g.qi];
        v.kind = r.kind;
        v.my = my == null ? null : my;
        if (g.step === 'mark' && isL) {
          v.cards = visibleCards(r);
          v.total = r.groups.length;
          v.at = r.at;
          v.grid = r.grid;
          v.endAt = api.timerEnd('mark');
          v.buzz = 'gsmark' + g.qi;
        }
        if (g.step === 'truth') {
          v.truth = r.truth;
          v.last = g.pos >= g.order.length - 1;
          if (isL) { v.nMatched = r.matched.length; v.pts = r.lpts; v.endAt = api.timerEnd('rev'); v.buzz = 'story' + g.qi; }
          else { v.gotIt = r.matched.indexOf(pid) >= 0; v.pts = v.gotIt ? (r.kind === 'typed' ? TYPED_PTS : MC_PTS) : 0; }
        }
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-guess host-game">';
      var L = R.esc(R.leaderName());
      function cardsHtml(cards, list) {
        return '<div class="gs-cards' + (list ? '' : ' grid' + (cards.length >= 10 ? ' g4' : '')) + '">' + cards.map(function (c, j) {
          // only the card just turned over animates (the host re-renders on every mark)
          var st = (c.mark === true ? ' ok' : (c.mark === false ? ' no' : ' wait')) + (list && c.mark == null && j === cards.length - 1 ? ' new' : '');
          return '<div class="gs-card' + st + '">' +
            '<span class="gs-mk">' + (c.mark === true ? '✓' : (c.mark === false ? '✗' : '…')) + '</span>' +
            '<div class="gs-ct">' + R.esc(c.text) + '</div>' +
            '<div class="gs-cw">' + c.who.map(function (id) { return '<span class="gs-whoi">' + R.av(id, 's', { bob: false }) + R.esc(R.name(id)) + '</span>'; }).join('') + '</div></div>';
        }).join('') + '</div>';
      }
      if (v.step === 'mode') {
        h += R.cue('🎲', L + ' is choosing how to play', L + '在选玩法', 'hg-big') +
          '<div class="gs-modes">' + MODES.map(function (m) { return '<div class="card gs-mode' + (m.id === DEFAULT_MODE ? ' def' : '') + '">' + R.bi(m.label, 'm') + '<div class="muted">' + R.esc(PD.t(m.sub)) + '</div></div>'; }).join('') + '</div>' +
          '<div class="center">' + R.readyClock(v.endAt, { label: PD.L('One typed starts by itself in', '马上自动开始“一题写答案”') }) + '</div>';
      } else if (v.step === 'answer') {
        var waiting = v.expected.filter(function (id) { return v.done.indexOf(id) < 0 && v.active.indexOf(id) >= 0; });
        h += '<div class="hg-row"><div class="hg-big"><span aria-hidden="true">🤔</span> ' + PD.L('How well do you know ' + L + '?', '你了解' + L + '吗？') + '</div>' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          R.cue('📱', 'What would ' + L + ' say?', L + '会怎么答？用手机作答', 'hg-line') +
          '<div class="gs-qlist">' + v.qs.map(function (q, i) {
            return '<div class="card gs-qcard"><span class="gs-qn">' + (i + 1) + '</span>' + R.bi(q.q, 'm') +
              (q.kind === 'typed' ? ('<span class="gs-type">✍️ ' + PD.L('Type it', '写答案') + '</span>') : '') + '</div>';
          }).join('') + '</div>' +
          '<div class="av-row">' + v.expected.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm', { crown: id === (R.view.leader && R.view.leader.id) }) +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : (v.prog[id] || 0) + '/' + v.n) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="hg-count">' + (waiting.length ? '⏳ ' + PD.L('Waiting on ', '等待：') + waiting.map(function (id) { return R.esc(R.name(id)); }).join(PD.L(', ', '、')) : ('✅ ' + PD.L('All in!', '都答完了！'))) + '</div>';
      } else if ((v.step === 'mark' || v.step === 'truth') && v.kind === 'typed') {
        h += '<div class="gs-qhead"><span class="gs-qn">' + (v.qi + 1) + '/' + v.n + ('</span> <span class="gs-type">✍️ ' + PD.L('Type it', '写答案') + '</span></div>') +
          '<div class="hg-prompt card">' + R.bi(v.q.q, 'l') + '</div>' +
          (v.answer == null ? '<div class="hg-big">🤷 ' + PD.L(L + ' didn\'t answer', L + '没有作答') + '</div>'
            : '<div class="gs-ans" aria-label="' + PD.L(L + '\u2019s answer', L + '的答案') + '">🤫 ' + PD.L(L + '\u2019s answer: ', L + '的答案：') + '<b>' + R.esc(v.answer) + '</b></div>') +
          (v.cards.length ? cardsHtml(v.cards, !v.grid) : '') +
          (v.blanks.length ? ('<div class="hg-line muted">🤷 ' + PD.L('No guess: ', '没猜：')) + v.blanks.map(function (id) { return R.esc(R.name(id)); }).join(', ') + '</div>' : '');
        if (v.step === 'mark') {
          h += '<div class="hg-line" aria-label="' + PD.L(L + ' marks each guess on their phone: close enough, or not', L + '在手机上判断每个猜测是否差不多') + '">⚖️ ' + PD.L(L + ': close enough? ✓ / ✗', L + '：差不多吗？✓ / ✗') + ' · ' +
            (v.grid ? v.total : v.cards.length + ' / ' + v.total) + '</div>';
        } else if (v.answer != null) {
          var nn = v.matched.length;
          h += '<div class="gs-verdict pop">' + (nn ? PD.L(nn + ' got it! +' + TYPED_PTS + ' each', nn + '人猜对！各+' + TYPED_PTS) + (v.lpts ? PD.L(', ', '，') + '+' + v.lpts + ' ' + L : '') : (v.total ? PD.L('Nobody got it! 😮', '没人猜对') : PD.L('Nobody guessed! 😮', '没人猜'))) + '</div>' +
            '<div class="gs-story">🗣️ ' + PD.L(L + ', tell the story!', L + '，讲讲为什么！') + '</div>' +
            '<div class="hg-line muted">⏱️ ' + R.timer(v.endAt) + '</div>';
        }
      } else if (v.step === 'counts' || v.step === 'truth') {
        var truth = v.step === 'truth' ? v.truth : null;
        h += '<div class="gs-qhead"><span class="gs-qn">' + (v.qi + 1) + '/' + v.n + '</span></div>' +
          '<div class="hg-prompt card">' + R.bi(v.q.q, 'l') + '</div>' +
          '<div class="gs-opts host">' + v.q.options.map(function (o, i) {
            var isT = truth === i;
            return '<div class="gs-opt' + (isT ? ' gs-true pop' : (truth != null ? ' gs-dim' : '')) + '" style="animation-delay:' + (v.step === 'counts' ? i * 0.35 : 0) + 's">' +
              '<span class="gs-l">' + LETTERS[i] + '</span><div class="gs-ot">' + R.bi(o, 'm') + '</div>' +
              '<span class="gs-c" aria-label="' + PD.L(v.counts[i] + ' picked this', v.counts[i] + '人选了这个') + '">' + v.counts[i] + '</span>' +
              (isT && v.matched.length ? '<div class="gs-who">' + v.matched.map(function (id) { return '<span class="gs-whoi">' + R.av(id, 's', { bob: false }) + R.esc(R.name(id)) + '</span>'; }).join('') + '</div>' : '') +
              '</div>';
          }).join('') +
          (truth === OTHER ? '<div class="gs-opt gs-true gs-other pop"><span class="gs-l">★</span><div class="gs-ot">' + R.bi(OTHER_LABEL, 'm') + '</div></div>' : '') +
          '</div>';
        if (v.step === 'counts') {
          h += '<div class="hg-drum" aria-label="' + PD.L(v.guessers + ' guess' + (v.guessers === 1 ? '' : 'es') + ' in: what did ' + L + ' really say?', v.guessers + '人猜了：' + L + '到底选了什么？') + '">🥁 🗳️ ' + v.guessers + ' · ' + PD.L('the answer is…', '揭晓答案…') + '</div>';
        } else if (v.truth == null) {
          h += '<div class="hg-big">🤷 ' + PD.L(L + ' didn\'t answer', L + '没有作答') + '</div>';
        } else {
          var n = v.matched.length;
          h += '<div class="gs-verdict pop">' + (v.truth === OTHER ? '★ ' + PD.L('Something else · Nobody could match it', '其他 · 没人能猜中') :
            (n ? PD.L(n + ' got it! +1 each', n + '人猜对！各+1') + (v.lpts ? PD.L(', ', '，') + '+' + v.lpts + ' ' + L : '') : PD.L('Nobody guessed it! 😮', '没人猜对'))) + '</div>' +
            '<div class="gs-story">🗣️ ' + PD.L(L + ', tell the story!', L + '，讲讲为什么！') + '</div>' +
            '<div class="hg-line muted">⏱️ ' + R.timer(v.endAt) + '</div>';
        }
      } else {
        h += ('<div class="hg-big">' + PD.L('Guess my answer', '猜猜我') + '</div>');
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-guess phone-game">';
      var L = R.esc(v.leaderName);
      function dots(cur, mine) {
        var s = '<div class="gs-dots" aria-label="' + PD.L('Question ' + (cur + 1) + ' of ' + v.n, '第' + (cur + 1) + '题，共' + v.n + '题') + '">';
        for (var i = 0; i < v.n; i++) s += '<span class="gs-dot' + (mine && mine[i] != null ? ' on' : '') + (i === cur ? ' cur' : '') + '"></span>';
        return s + '</div>';
      }
      function said(q, a) {
        if (a == null) return '—';
        if (q.kind === 'typed') return a === '' ? PD.L('I don\'t know', '不知道') : '\u201c' + R.esc(a) + '\u201d';
        return R.esc(PD.t(optLabel(q, a)));
      }
      if (v.step === 'mode') {
        if (v.leader) {
          h += R.cue('🎲', 'How do you want to play?', '怎么玩？', 'ph-task') +
            '<div class="gs-opts">' + v.modes.map(function (m) {
              return '<button type="button" class="choice gs-opt gs-modeb' + (m.id === v.def ? ' def' : '') + '" data-act="g:mode" data-v="' + m.id + '"><span class="gs-ot">' + R.bi(m.label, 's') + '<small>' + R.esc(PD.t(m.sub)) + '</small></span></button>';
            }).join('') + '</div>' +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.lookUp('🎲 ' + PD.L(L + ' is choosing how to play', L + '在选玩法')) + '<div class="center">' + R.timer(v.endAt) + '</div>';
        }
      } else if (v.step === 'answer') {
        if (!v.locked) {
          var typed = v.q.kind === 'typed';
          h += dots(v.qi, v.mine) + (v.leader ? R.mascot('shh', 'mascot xs') + '' : '') +
            (v.leader ? R.cue('🤫', 'Your true answer', typed ? '写真实答案' : '你的真实答案', 'ph-task') : R.cue('🤔', 'What would ' + L + ' say?', L + (typed ? '会怎么答？' : '会怎么选？'), 'ph-task')) +
            '<div class="card ph-prompt">' + R.bi(v.q.q, 'm') + '</div>';
          if (typed) {
            h += '<form class="gs-form" data-form="g:write"><textarea name="v" data-keep="gsw' + v.qi + '" maxlength="' + MAX_LEN + ('" rows="2" enterkeyhint="done" autocomplete="off" placeholder="' + PD.L('Short answer, 1–3 words', '简短回答') + '" aria-label="' + PD.L('Your answer', '你的答案') + '"></textarea>') +
              ('<button type="submit" class="btn gold wide">🔒 ' + PD.L('Lock it in', '确定') + '</button></form>') +
              (v.rude ? ('<div class="ph-warn">' + PD.L('Try other words 🙂', '换个说法') + '</div>') : '') +
              '<div class="muted center gs-hint">' + (v.leader ? ('✍️ ' + PD.L('Short', '简短就好')) : ('≈ ' + PD.L('Close enough counts', '差不多就算'))) + '</div>' +
              (v.leader ? '' : R.gbtn(('🤷 ' + PD.L('I don\'t know', '不知道')), 'blank', String(v.qi), 'ghost wide'));
          } else {
            h += '<div class="gs-opts">' + v.q.options.map(function (o, i) {
              return '<button type="button" class="choice gs-opt" data-act="g:ans" data-v="' + v.qi + ':' + i + '"><span class="gs-l">' + LETTERS[i] + '</span><span class="gs-ot">' + R.bi(o, 's') + '</span></button>';
            }).join('') +
            (v.leader ? '<button type="button" class="choice gs-opt gs-other" data-act="g:ans" data-v="' + v.qi + ':' + OTHER + '"><span class="gs-l">★</span><span class="gs-ot">' + R.bi(OTHER_LABEL, 's') + '<small>' + PD.L('None of these fit (nobody can match it)', '都不对（没人能猜中）') + '</small></span></button>' : '') +
            '</div>';
          }
        } else {
          h += R.locked(PD.L('Locked in ✓', '已锁定'), v.leader ? ('🤫 ' + PD.L('Secret', '保密')) : '') +
            '<ul class="gs-mine">' + v.qs.map(function (q, i) {
              var a = v.mine[i];
              var tag = q.kind === 'typed' ? '✍' : (a === OTHER ? '★' : (a == null ? '–' : LETTERS[a]));
              return '<li><span class="gs-l sm">' + tag + '</span>' + R.esc(PD.t(q.q)) + ' → <b>' + said(q, a) + '</b></li>';
            }).join('') + '</ul>' +
            '<div class="muted center">' + (v.waiting.length ? '⏳ ' + PD.L('Waiting on ', '等待：') + v.waiting.map(function (id) { return R.esc(R.name(id)); }).join(PD.L(', ', '、')) : '✅ ' + PD.L('All in!', '都答完了！')) + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'mark') {
        if (v.leader) {
          var allSeen = v.at >= v.total;
          h += (v.grid ? R.cue('✓', 'Tap the close ones', '点“差不多”的', 'ph-task') : R.cue('⚖️', 'Close enough?', '差不多吗？', 'ph-task')) +
            '<div class="muted" aria-label="' + PD.L('Your answer', '你的答案') + '">🤫 <b>' + said(v.q, v.my) + '</b></div>' +
            '<div class="gs-mlist' + (v.grid ? ' grid' : '') + '">' + v.cards.map(function (c, j) {
              var who = c.who.map(function (id) { return R.esc(R.name(id)); }).join(', ');
              if (v.grid) {
                return '<button type="button" class="choice gs-mcard' + (c.mark === true ? ' ok' : '') + '" data-act="g:mark" data-v="' + v.qi + ':' + j + ':' + (c.mark === true ? 'n' : 'y') + '">' +
                  '<span class="gs-mk">' + (c.mark === true ? '✓' : '✗') + '</span><span class="gs-ct">' + R.esc(c.text) + '</span><small>' + who + '</small></button>';
              }
              var cur = j === v.at;
              return '<div class="gs-mrow' + (cur ? ' cur' : '') + (c.mark === true ? ' ok' : (c.mark === false ? ' no' : '')) + '">' +
                '<div class="gs-ct">' + R.esc(c.text) + '<small>' + who + '</small></div>' +
                '<div class="gs-mbtns">' +
                  R.gbtn('✓' + (cur ? (' ' + PD.L('Close enough', '差不多')) : ''), 'mark', v.qi + ':' + j + ':y', 'jade' + (c.mark === true ? ' on' : '')) +
                  R.gbtn('✗' + (cur ? (' ' + PD.L('Not it', '不对')) : ''), 'mark', v.qi + ':' + j + ':n', 'ghost' + (c.mark === false ? ' on' : '')) +
                '</div></div>';
            }).join('') + '</div>' +
            (allSeen ? R.gbtn(PD.L('Done marking', '打完分'), 'markdone', String(v.qi), 'gold wide') : '<div class="muted center" aria-label="' + PD.L('Guess ' + (v.at + 1) + ' of ' + v.total, '第' + (v.at + 1) + '个，共' + v.total + '个') + '">' + (v.at + 1) + ' / ' + v.total + '</div>') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.lookUp('⚖️ ' + PD.L(L + ' is judging', L + '正在判答案')) +
            (v.my != null ? '<div class="muted center">' + PD.L('Your guess: ', '你猜：') + '<b>' + said(v.q, v.my) + '</b></div>' : '');
        }
      } else if (v.step === 'counts') {
        h += R.lookUp('🥁 ' + (v.qi + 1) + ' / ' + v.n) +
          (v.my != null ? '<div class="muted center">' + (v.leader ? PD.L('Your answer: ', '你的答案：') : PD.L('Your guess: ', '你猜：')) + '<b>' + said(v.q, v.my) + '</b></div>' : '');
      } else if (v.step === 'truth') {
        if (v.leader) {
          h += '<div class="ph-result' + (v.pts ? ' good' : '') + '">' +
            (v.truth != null ? R.ptsBig(v.pts) : '') +
            '<div>' + (v.truth == null ? '🤷 —' : '🤫 <b>' + said(v.q, v.truth) + '</b>') + '</div>' +
            (v.truth != null ? '<div aria-label="' + (v.kind === 'typed' ? PD.L(v.nMatched + ' got it', v.nMatched + '人猜对') : PD.L(v.nMatched + ' matched you', v.nMatched + '人猜中你')) + '">✅ ' + v.nMatched + '</div>' : '') + '</div>' +
            (v.truth != null ? R.cue('🗣️', 'Tell the story!', '讲讲为什么！', 'ph-task center') + (v.truth === OTHER ? '<div class="muted center">★ ' + PD.L('What\'s your real answer?', '你的真实答案是什么？') + '</div>' : '') : '') +
            R.gbtn(v.last ? ('✅ ' + PD.L('Done', '完成')) : ('⏭ ' + PD.L('Next question', '下一题')), 'next', String(v.qi), 'gold wide') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += '<div class="ph-result' + (v.gotIt ? ' good' : '') + '">' +
            '<div class="ph-big">' + (v.gotIt ? (v.kind === 'typed' ? PD.L('Close enough! +', '差不多！+') + TYPED_PTS + ' ✓' : PD.L('You got it! +1 ✓', '猜对了！+1 ✓')) : (v.truth == null ? '🤷 ' + L : PD.L(L + ' said ', L + '的答案：') + said(v.q, v.truth))) + '</div>' +
            (v.my == null ? '<div>🤔 —</div>' : '<div aria-label="' + PD.L('You guessed', '你猜的') + '">🤔 <b>' + said(v.q, v.my) + '</b></div>') + '</div>' +
            (v.truth != null ? R.lookUp('🗣️ ' + L) : '');
        }
      } else {
        h += R.lookUp('');
      }
      return h + '</div>';
    },

    css: [
      '.rg-guess .gs-qlist{display:flex;flex-direction:column;gap:10px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-guess .gs-qcard{display:flex;align-items:center;gap:16px;padding:12px 20px;text-align:left}',
      '.rg-guess .gs-qcard .bi{text-align:left;flex:1;min-width:0}',
      '.rg-guess .gs-qn{flex:0 0 auto;min-width:44px;height:44px;padding:0 10px;border-radius:var(--radius-pill);background:var(--lavender);color:var(--ink);font:800 22px var(--font-head);display:inline-flex;align-items:center;justify-content:center}',
      '.rg-guess .gs-type{flex:0 0 auto;display:inline-block;padding:4px 12px;border-radius:var(--radius-pill);background:var(--gold);color:var(--ink);font-weight:800;font-size:18px}',
      '.rg-guess .gs-qhead{text-align:center}',
      '.rg-guess .gs-opts{display:flex;flex-direction:column;gap:10px}',
      '.rg-guess .gs-opts.host{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;width:100%;max-width:1200px;margin:0 auto}',
      '.rg-guess .gs-opt{position:relative;display:flex;align-items:center;gap:12px;background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:12px 16px;text-align:left;min-height:var(--tap);transition:opacity .4s,transform .4s}',
      '.rg-guess .gs-opts.host .gs-opt{flex-wrap:wrap;padding:16px 20px;animation:gs-in .45s ease-out both}',
      '.rg-guess button.gs-opt{width:100%;min-height:64px;border-radius:20px}',
      '.rg-guess .gs-modeb.def{box-shadow:var(--shadow-sm),inset 0 0 0 4px var(--gold)}',
      '.rg-guess .gs-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;width:100%;max-width:1100px;margin:16px auto}',
      '.rg-guess .gs-mode{padding:16px;text-align:center}',
      '.rg-guess .gs-mode.def{box-shadow:var(--shadow),inset 0 0 0 4px var(--gold)}',
      '.rg-guess .gs-l{flex:0 0 auto;width:44px;height:44px;border-radius:50%;background:var(--lavender);color:var(--ink);font:800 22px var(--font-head);display:inline-flex;align-items:center;justify-content:center}',
      '.rg-guess .gs-l.sm{width:30px;height:30px;font-size:16px;margin-right:6px;vertical-align:middle}',
      '.rg-guess .gs-ot{flex:1;min-width:0;overflow-wrap:anywhere}',
      '.rg-guess .gs-ot .bi{text-align:left}',
      '.rg-guess .gs-ot small{display:block;font-weight:600;font-size:14px;color:var(--ink-soft)}',
      '.rg-guess .gs-c{flex:0 0 auto;min-width:56px;text-align:right;font:900 var(--host-name) var(--font-head)}',
      '.rg-guess .gs-opt.gs-true{background:var(--good-bg);box-shadow:var(--shadow),inset 0 0 0 4px var(--jade-btn);transform:scale(1.03)}',
      '.rg-guess .gs-opt.gs-true .gs-l{background:var(--jade-btn);color:var(--on-strong)}',
      '.rg-guess .gs-opt.gs-dim{opacity:var(--offline-opacity,.7)}',
      '.rg-guess .gs-opt.gs-other{background:var(--surface-2)}',
      '.rg-guess .gs-opts.host .gs-other{grid-column:1/-1}',
      '.rg-guess .gs-who{flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px 14px;padding-top:8px}',
      '.rg-guess .gs-whoi{display:inline-flex;align-items:center;gap:6px;font-weight:800;font-size:var(--host-body)}',
      '.rg-guess .gs-verdict{font:700 var(--host-title) var(--font-head);color:var(--good-text);text-align:center;line-height:1.1}',
      '.rg-guess .gs-story{font:700 var(--host-name) var(--font-head);color:var(--red-dark);text-align:center}',
      '.rg-guess .gs-ans{font:700 var(--host-name) var(--font-head);text-align:center;color:var(--good-text);overflow-wrap:anywhere;margin:6px 0}',
      '.rg-guess .gs-cards{display:flex;flex-direction:column;gap:10px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-guess .gs-cards.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
      '.rg-guess .gs-cards.grid.g4{grid-template-columns:repeat(4,minmax(0,1fr))}',
      '.rg-guess .gs-card{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:10px 16px;transition:opacity .3s,background .3s}',
      '.rg-guess .gs-card.new{animation:gs-in .4s ease-out both}',
      '.rg-guess .gs-card.ok{background:var(--good-bg);box-shadow:var(--shadow-sm),inset 0 0 0 4px var(--jade-btn)}',
      '.rg-guess .gs-card.no{opacity:var(--offline-opacity,.7)}',
      '.rg-guess .gs-card .gs-ct{flex:1;min-width:0;font:700 var(--host-body) var(--font-head);overflow-wrap:anywhere}',
      '.rg-guess .gs-cards:not(.grid) .gs-card .gs-ct{font-size:var(--host-name)}',
      '.rg-guess .gs-cards.grid .gs-whoi{font-size:18px}',
      '.rg-guess .gs-cw{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px 12px}',
      '.rg-guess .gs-mk{flex:0 0 auto;width:40px;height:40px;border-radius:50%;background:var(--line);display:inline-flex;align-items:center;justify-content:center;font:900 22px var(--font-head)}',
      '.rg-guess .ok .gs-mk{background:var(--jade-btn);color:var(--on-strong)}',
      '.rg-guess .gs-form{display:flex;flex-direction:column;gap:10px}',
      '.rg-guess .gs-form textarea{width:100%;font-size:22px;padding:12px;border-radius:16px;border:2px solid var(--line);font-family:inherit;resize:none;box-sizing:border-box}',
      '.rg-guess .gs-hint{font-size:14px}',
      '.rg-guess .ph-warn{color:var(--red-dark);font-weight:800;text-align:center}',
      '.rg-guess .gs-mlist{display:flex;flex-direction:column;gap:8px}',
      '.rg-guess .gs-mlist.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
      '.rg-guess .gs-mrow{background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:8px 12px;display:flex;flex-direction:column;gap:6px}',
      '.rg-guess .gs-mrow.cur{box-shadow:var(--shadow-sm),inset 0 0 0 3px var(--gold)}',
      '.rg-guess .gs-mrow.ok{background:var(--good-bg)}',
      '.rg-guess .gs-mrow .gs-ct{font-weight:800;font-size:20px;overflow-wrap:anywhere}',
      '.rg-guess .gs-mrow small,.rg-guess .gs-mcard small{display:block;font-weight:600;font-size:13px;color:var(--ink-soft)}',
      '.rg-guess .gs-mbtns{display:flex;gap:8px}',
      '.rg-guess .gs-mbtns .btn{flex:1;min-height:56px}',
      '.rg-guess .gs-mbtns .btn:not(.on){opacity:.8}',
      '.rg-guess .gs-mcard{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:72px;padding:8px 10px;text-align:left}',
      '.rg-guess .gs-mcard .gs-ct{font-weight:800;font-size:18px;overflow-wrap:anywhere}',
      '.rg-guess .gs-mcard .gs-mk{width:30px;height:30px;font-size:16px}',
      '.rg-guess .gs-mcard.ok{background:var(--good-bg);box-shadow:inset 0 0 0 3px var(--jade-btn)}',
      '.rg-guess .gs-dots{display:flex;justify-content:center;gap:8px}',
      '.rg-guess .gs-dot{width:14px;height:14px;border-radius:50%;background:var(--line)}',
      '.rg-guess .gs-dot.on{background:var(--jade-btn)}',
      '.rg-guess .gs-dot.cur{box-shadow:0 0 0 3px var(--gold)}',
      '.rg-guess .gs-mine{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-weight:600;overflow-wrap:anywhere}',
      '@keyframes gs-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion: reduce){.rg-guess .gs-opts.host .gs-opt,.rg-guess .gs-card.new{animation:none}.rg-guess .gs-opt.gs-true{transform:none}}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
