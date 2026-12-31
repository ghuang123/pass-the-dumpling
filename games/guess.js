/* Guess my answer 猜猜我 — game room version.
   3 questions about the leader per turn. At the same time, on their own phones:
   the leader secretly answers all 3 (4 options + "Something else 其他", which nobody can match), and every
   other player guesses all 3 ("What would NAME say?"). 60 s for everything; ends early when everyone is done;
   anyone who misses the timer abstains on the questions they didn't answer.
   Reveal on the host, one question at a time: option cards with counts only, then the true answer glows with
   the avatars of who matched, then "Tell the story!". +1 per match; leader +1 per match, up to +3 per question.
   Answers never leave the host except to their owner, and nobody sees who matched before the true answer. */
(function (root) {
  'use strict';
  var PDR = root.PDR;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'guess';
  var QN = 3, OTHER = 4, ANSWER_SECS = 60, POLL_MS = 1000, COUNTS_MS = 4000, STORY_MS = 45000, NO_TRUTH_MS = 8000, LEADER_CAP = 3;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var OTHER_LABEL = { en: 'Something else', zh: '其他', py: 'qítā' };
  var FALLBACK = [
    { q: { en: 'What\'s my favorite dumpling filling?', zh: '我最喜欢什么馅的饺子？', py: 'Wǒ zuì xǐhuan shénme xiàn de jiǎozi?' },
      options: [{ en: 'Pork and cabbage', zh: '猪肉白菜', py: 'zhūròu báicài' }, { en: 'Shrimp', zh: '虾仁', py: 'xiārén' }, { en: 'Chive and egg', zh: '韭菜鸡蛋', py: 'jiǔcài jīdàn' }, { en: 'Veggie', zh: '素馅', py: 'sù xiàn' }] },
    { q: { en: 'What would I do on a free day?', zh: '如果我有一天空闲，我会做什么？', py: 'Rúguǒ wǒ yǒu yì tiān kòngxián, wǒ huì zuò shénme?' },
      options: [{ en: 'Sleep in', zh: '睡懒觉', py: 'shuì lǎnjiào' }, { en: 'Go hiking', zh: '去爬山', py: 'qù páshān' }, { en: 'Cook a big meal', zh: '做一顿大餐', py: 'zuò yí dùn dàcān' }, { en: 'Watch shows', zh: '看剧', py: 'kàn jù' }] },
    { q: { en: 'Which animal am I most like?', zh: '我最像哪种动物？', py: 'Wǒ zuì xiàng nǎ zhǒng dòngwù?' },
      options: [{ en: 'Cat', zh: '猫', py: 'māo' }, { en: 'Dog', zh: '狗', py: 'gǒu' }, { en: 'Panda', zh: '熊猫', py: 'xióngmāo' }, { en: 'Monkey', zh: '猴子', py: 'hóuzi' }] }
  ];

  function T(x) { return { en: String((x && x.en) || ''), zh: String((x && x.zh) || ''), py: String((x && x.py) || '') }; }
  function okQ(q) { return q && q.q && q.q.en && Array.isArray(q.options) && q.options.length >= 4; }
  function pickQs(api) {
    var list = (api.data && Array.isArray(api.data.guess)) ? api.data.guess.filter(okQ) : [];
    if (list.length < QN) list = FALLBACK;
    var qs = (api.draw(list, ID, QN) || []).filter(okQ);
    // top up from the fallback if the draw came back short (should not happen with 40 questions)
    for (var i = 0; qs.length < QN && i < FALLBACK.length; i++) {
      if (!qs.some(function (q) { return q.q.en === FALLBACK[i].q.en; })) qs.push(FALLBACK[i]);
    }
    return qs.slice(0, QN).map(function (q) { return { q: T(q.q), options: q.options.slice(0, 4).map(T) }; });
  }

  function isLeader(api, pid) { return pid === api.leader.id; }
  function answersOf(api, pid) { var g = api.g; return isLeader(api, pid) ? g.lead : g.guesses[pid]; }
  function nextIdx(arr) { if (!arr) return QN; for (var i = 0; i < QN; i++) if (arr[i] == null) return i; return QN; }
  function doneAll(api, pid) { return nextIdx(answersOf(api, pid)) >= QN; }
  function answeredCount(api, pid) { var a = answersOf(api, pid) || []; return a.filter(function (x) { return x != null; }).length; }
  function allIn(api) {
    var act = api.activeIds();
    return act.length > 0 && act.every(function (id) { return doneAll(api, id); });
  }

  function tally(api) {
    var g = api.g;
    if (g.step !== 'answer') return;
    api.clearTimer('answer');
    api.clearTimer('chk');
    g.res = g.qs.map(function (q, i) {
      var counts = [0, 0, 0, 0], guessers = 0;
      api.others.forEach(function (p) {
        var a = (g.guesses[p.id] || [])[i];
        if (a != null && a >= 0 && a < 4) { counts[a]++; guessers++; }
      });
      var truth = g.lead[i] == null ? null : g.lead[i];
      var matched = truth == null || truth === OTHER ? [] : api.others.filter(function (p) { return (g.guesses[p.id] || [])[i] === truth; }).map(function (p) { return p.id; });
      return { counts: counts, guessers: guessers, truth: truth, matched: matched, lpts: Math.min(matched.length, LEADER_CAP), skip: !guessers && truth == null };
    });
    g.order = [];
    g.res.forEach(function (r, i) { if (!r.skip) g.order.push(i); });
    g.pos = 0;
    if (!g.order.length) return finish(api);
    showCounts(api);
  }
  function showCounts(api) {
    var g = api.g;
    g.qi = g.order[g.pos];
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
      r.matched.forEach(function (id) { api.award(id, 1); });
      if (r.lpts) api.award(api.leader.id, r.lpts);
    }
    api.setTimer('rev', r.truth == null ? NO_TRUTH_MS : STORY_MS);
    api.sfx(r.matched.length ? 'good' : 'reveal');
  }
  function nextQ(api) {
    var g = api.g;
    if (g.step !== 'truth') return;
    api.clearTimer('rev');
    g.pos++;
    if (g.pos >= g.order.length) return finish(api);
    showCounts(api);
  }
  function optLabel(q, a) { return a === OTHER ? OTHER_LABEL : (q.options[a] || { en: '?' }); }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    g.step = 'done';
    api.clearTimer('answer'); api.clearTimer('chk'); api.clearTimer('rev');
    var L = api.leader.name, lines = [], total = 0;
    (g.order || []).forEach(function (i) {
      var r = g.res[i], q = g.qs[i];
      total += r.matched.length;
      var said = r.truth == null ? L + ' didn\'t answer' : L + ': ' + optLabel(q, r.truth).en;
      var pts = [];
      if (r.matched.length) pts.push('+1 ' + r.matched.map(api.name).join(', '));
      if (r.lpts) pts.push('+' + r.lpts + ' ' + L);
      lines.push({ text: 'Q' + (i + 1) + ' ' + q.q.en + ' ' + said + ' · ' + r.matched.length + ' matched', pts: pts.join(' · ') });
    });
    if (!lines.length) lines.push({ text: 'No answers came in this time.' });
    api.finish({ title: !(g.order || []).length ? 'Guess my answer' : (total ? total + ' match' + (total === 1 ? '' : 'es') + ' for ' + L + '!' : 'Nobody guessed ' + L + '! 😮'), lines: lines });
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Guess my answer', zh: '猜猜我', py: 'cāicai wǒ' },
    blurb: { en: '3 questions about you. You answer in secret, everyone guesses on their phone.', zh: '三个关于你的问题。你秘密作答，大家用手机猜。' },
    color: '#7a4cc2',
    minPlayers: 3,

    start: function (api) {
      var g = api.g;
      g.qs = pickQs(api);
      g.lead = [null, null, null];
      g.guesses = {};
      api.others.forEach(function (p) { g.guesses[p.id] = [null, null, null]; });
      g.step = 'answer';
      api.setTimer('answer', api.secs(ANSWER_SECS) * 1000);
      api.setTimer('chk', POLL_MS);
    },

    // value for 'ans' is "questionIndex:option" so a double tap can never answer the next question
    // Someone dropped or sat out: if everyone still here has answered, reveal now (the 1 s poll is the backstop).
    onPlayers: function (api) { if (api.g.step === 'answer' && allIn(api)) tally(api); },

    act: function (api, pid, a, v) {
      var g = api.g;
      v = String(v == null ? '' : v);
      if (a === 'ans' && g.step === 'answer' && api.inGame(pid)) {
        var m = /^([0-2]):([0-4])$/.exec(v);
        if (!m) return;
        var qi = +m[1], opt = +m[2], arr = answersOf(api, pid);
        if (!arr || qi !== nextIdx(arr)) return;               // stale or double tap
        if (opt === OTHER && !isLeader(api, pid)) return;        // only the leader has "Something else"
        arr[qi] = opt;
        if (nextIdx(arr) >= QN) api.sfx('tap');
        if (allIn(api)) tally(api);
        return;
      }
      if (a === 'next' && isLeader(api, pid) && g.step === 'truth' && v === String(g.qi)) return nextQ(api);
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'answer') return tally(api);
      if (name === 'chk' && g.step === 'answer') {
        // someone may have dropped while everyone else was done: disconnected players abstain
        if (allIn(api)) return tally(api);
        api.setTimer('chk', POLL_MS);
        return;
      }
      if (name === 'rev') {
        if (g.step === 'counts') return showTruth(api);
        if (g.step === 'truth') return nextQ(api);
      }
    },

    // Public. During answering: questions + who has finished (never what). Reveal: counts first,
    // then (truth step only) the true answer and who matched, for the current question only.
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, n: QN };
      if (g.step === 'answer') {
        v.qs = g.qs;
        v.endAt = api.timerEnd('answer');
        v.expected = api.players.map(function (p) { return p.id; });
        v.active = api.activeIds();
        v.done = v.expected.filter(function (id) { return doneAll(api, id); });
        v.prog = {};
        v.expected.forEach(function (id) { v.prog[id] = answeredCount(api, id); });
      }
      if (g.step === 'counts' || g.step === 'truth') {
        var r = g.res[g.qi];
        v.qi = g.qi;
        v.pos = g.pos;
        v.of = g.order.length;
        v.q = g.qs[g.qi];
        v.counts = r.counts.slice();
        v.guessers = r.guessers;
        v.endAt = api.timerEnd('rev');
        if (g.step === 'truth') {
          v.truth = r.truth;
          v.matched = r.matched.slice();
          v.lpts = r.lpts;
          v.last = g.pos >= g.order.length - 1;
        }
      }
      return v;
    },

    // Private: this phone's own answers only.
    phoneView: function (api, pid) {
      var g = api.g, isL = isLeader(api, pid);
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, n: QN };
      if (g.step === 'answer') {
        var mine = (answersOf(api, pid) || [null, null, null]).slice();
        var i = nextIdx(mine);
        v.endAt = api.timerEnd('answer');
        v.mine = mine;
        if (i < QN) {
          v.qi = i;
          v.q = g.qs[i];
          v.buzz = 'answer';
        } else {
          v.locked = true;
          v.qs = g.qs.map(function (q) { return { q: q.q, options: q.options }; });
          v.waiting = api.activeIds().filter(function (id) { return !doneAll(api, id); });
        }
      }
      if (g.step === 'counts' || g.step === 'truth') {
        var r = g.res[g.qi], my = (answersOf(api, pid) || [])[g.qi];
        v.qi = g.qi;
        v.q = g.qs[g.qi];
        v.my = my == null ? null : my;
        if (g.step === 'truth') {
          v.truth = r.truth;
          v.last = g.pos >= g.order.length - 1;
          if (isL) { v.nMatched = r.matched.length; v.pts = r.lpts; v.endAt = api.timerEnd('rev'); v.buzz = 'story' + g.qi; }
          else { v.gotIt = r.matched.indexOf(pid) >= 0; v.pts = v.gotIt ? 1 : 0; }
        }
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-guess host-game">';
      var L = R.esc(R.leaderName());
      if (v.step === 'answer') {
        var waiting = v.expected.filter(function (id) { return v.done.indexOf(id) < 0 && v.active.indexOf(id) >= 0; });
        h += '<div class="hg-row"><div class="hg-big">How well do you know ' + L + '? · 你了解' + L + '吗？</div>' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="hg-line">' + L + ' answers in secret. Everyone else: what would ' + L + ' say? · 用手机作答</div>' +
          '<div class="gs-qlist">' + v.qs.map(function (q, i) {
            return '<div class="card gs-qcard"><span class="gs-qn">' + (i + 1) + '</span>' + R.bi(q.q, 'm') + '</div>';
          }).join('') + '</div>' +
          '<div class="av-row">' + v.expected.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm', { crown: id === (R.view.leader && R.view.leader.id) }) +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : (v.prog[id] || 0) + '/' + v.n) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="hg-count">' + (waiting.length ? 'Waiting on ' + waiting.map(function (id) { return R.esc(R.name(id)); }).join(', ') + '… · 等待中' : 'All in! · 都答完了！') + '</div>';
      } else if (v.step === 'counts' || v.step === 'truth') {
        var truth = v.step === 'truth' ? v.truth : null;
        h += '<div class="gs-qhead"><span class="gs-qn">' + (v.qi + 1) + '/' + v.n + '</span></div>' +
          '<div class="hg-prompt card">' + R.bi(v.q.q, 'l') + '</div>' +
          '<div class="gs-opts host">' + v.q.options.map(function (o, i) {
            var isT = truth === i;
            return '<div class="gs-opt' + (isT ? ' gs-true pop' : (truth != null ? ' gs-dim' : '')) + '" style="animation-delay:' + (v.step === 'counts' ? i * 0.35 : 0) + 's">' +
              '<span class="gs-l">' + LETTERS[i] + '</span><div class="gs-ot">' + R.bi(o, 'm') + '</div>' +
              '<span class="gs-c" aria-label="' + v.counts[i] + ' picked this">' + v.counts[i] + '</span>' +
              (isT && v.matched.length ? '<div class="gs-who">' + v.matched.map(function (id) { return '<span class="gs-whoi">' + R.av(id, 's', { bob: false }) + R.esc(R.name(id)) + '</span>'; }).join('') + '</div>' : '') +
              '</div>';
          }).join('') +
          (truth === OTHER ? '<div class="gs-opt gs-true gs-other pop"><span class="gs-l">★</span><div class="gs-ot">' + R.bi(OTHER_LABEL, 'm') + '</div></div>' : '') +
          '</div>';
        if (v.step === 'counts') {
          h += '<div class="hg-drum">' + v.guessers + ' guess' + (v.guessers === 1 ? '' : 'es') + ' in… what did ' + L + ' really say? · 揭晓答案…</div>';
        } else if (v.truth == null) {
          h += '<div class="hg-big">' + L + ' didn\'t answer this one · 没有作答</div>';
        } else {
          var n = v.matched.length;
          h += '<div class="gs-verdict pop">' + (v.truth === OTHER ? L + ' picked something else! Nobody could match it.' :
            (n ? n + ' got it! +1 each' + (v.lpts ? ', +' + v.lpts + ' ' + L : '') : 'Nobody guessed it! 😮 · 没人猜对')) + '</div>' +
            '<div class="gs-story">' + L + ', tell the story! ' + (v.truth === OTHER ? 'What\'s your real answer?' : 'Why that answer?') + ' · 讲讲为什么！</div>' +
            '<div class="hg-line muted">' + R.timer(v.endAt) + ' ' + (v.last ? L + ' taps Done when the story is over' : L + ' taps Next when the story is over') + '</div>';
        }
      } else {
        h += '<div class="hg-big">Guess my answer · 猜猜我</div>';
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-guess phone-game">';
      var L = R.esc(v.leaderName);
      function dots(cur, mine) {
        var s = '<div class="gs-dots" aria-label="Question ' + (cur + 1) + ' of ' + v.n + '">';
        for (var i = 0; i < v.n; i++) s += '<span class="gs-dot' + (mine && mine[i] != null ? ' on' : '') + (i === cur ? ' cur' : '') + '"></span>';
        return s + '</div>';
      }
      if (v.step === 'answer') {
        if (!v.locked) {
          h += dots(v.qi, v.mine) +
            '<div class="ph-task">' + (v.leader ? 'Your true answer 🤫 · 你的真实答案' : 'What would ' + L + ' say? 🤔 · ' + L + '会怎么选？') +
            '<br><small>Question ' + (v.qi + 1) + ' of ' + v.n + (v.leader ? ' · keep a straight face!' : ' · guess ' + L + '\'s answer, not yours') + '</small></div>' +
            '<div class="card ph-prompt">' + R.bi(v.q.q, 'm') + '</div>' +
            '<div class="gs-opts">' + v.q.options.map(function (o, i) {
              return '<button type="button" class="choice gs-opt" data-act="g:ans" data-v="' + v.qi + ':' + i + '"><span class="gs-l">' + LETTERS[i] + '</span><span class="gs-ot">' + R.bi(o, 's') + '</span></button>';
            }).join('') +
            (v.leader ? '<button type="button" class="choice gs-opt gs-other" data-act="g:ans" data-v="' + v.qi + ':' + OTHER + '"><span class="gs-l">★</span><span class="gs-ot">' + R.bi(OTHER_LABEL, 's') + '<small>None of these fit (nobody can match it)</small></span></button>' : '') +
            '</div>';
        } else {
          h += R.locked('Locked in ✓ · 已锁定', v.leader ? 'Your answers are secret until the reveal.' : 'Your guesses are in.') +
            '<ul class="gs-mine">' + v.qs.map(function (q, i) {
              var a = v.mine[i];
              return '<li><span class="gs-l sm">' + (a === OTHER ? '★' : (a == null ? '–' : LETTERS[a])) + '</span>' + R.esc(q.q.en) + ' → <b>' + (a == null ? '—' : R.esc(optLabel(q, a).en)) + '</b></li>';
            }).join('') + '</ul>' +
            '<div class="muted center">' + (v.waiting.length ? 'Waiting on ' + v.waiting.map(function (id) { return R.esc(R.name(id)); }).join(', ') + '…' : 'All in!') + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'counts') {
        h += R.lookUp('Question ' + (v.qi + 1) + ': what did ' + L + ' really say?') +
          (v.my != null ? '<div class="muted center">' + (v.leader ? 'Your answer: ' : 'Your guess: ') + '<b>' + R.esc(optLabel(v.q, v.my).en) + '</b></div>' : '');
      } else if (v.step === 'truth') {
        if (v.leader) {
          h += '<div class="ph-result' + (v.pts ? ' good' : '') + '">' +
            '<div>' + (v.truth == null ? 'You didn\'t answer this one.' : 'Your answer: <b>' + R.esc(optLabel(v.q, v.truth).en) + '</b>') + '</div>' +
            (v.truth != null ? '<div>' + v.nMatched + ' matched you' + (v.pts ? ': +' + v.pts + ' for you!' : '') + '</div>' : '') + '</div>' +
            (v.truth != null ? '<div class="ph-task center">Tell the story! 讲讲为什么！<br><small>' + (v.truth === OTHER ? 'What\'s your real answer?' : 'Why that answer?') + '</small></div>' : '') +
            R.gbtn(v.last ? 'Done · 完成' : 'Next question · 下一题', 'next', String(v.qi), 'gold wide') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += '<div class="ph-result' + (v.gotIt ? ' good' : '') + '">' +
            (v.my == null ? '<div>No guess from you on this one.</div>' : '<div>You guessed <b>' + R.esc(optLabel(v.q, v.my).en) + '</b></div>') +
            '<div class="ph-big">' + (v.gotIt ? 'You got it! +1 ✓' : (v.truth == null ? 'No answer from ' + L : L + ' said ' + R.esc(optLabel(v.q, v.truth).en))) + '</div></div>' +
            (v.truth != null ? R.lookUp(L + ' is telling the story') : '');
        }
      } else {
        h += R.lookUp('');
      }
      return h + '</div>';
    },

    css: [
      '.rg-guess .gs-qlist{display:flex;flex-direction:column;gap:10px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-guess .gs-qcard{display:flex;align-items:center;gap:16px;padding:12px 20px;text-align:left}',
      '.rg-guess .gs-qcard .bi{text-align:left}',
      '.rg-guess .gs-qn{flex:0 0 auto;min-width:44px;height:44px;padding:0 10px;border-radius:var(--radius-pill);background:var(--lavender);color:var(--ink);font:800 22px var(--font-head);display:inline-flex;align-items:center;justify-content:center}',
      '.rg-guess .gs-qhead{text-align:center}',
      '.rg-guess .gs-opts{display:flex;flex-direction:column;gap:10px}',
      '.rg-guess .gs-opts.host{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;width:100%;max-width:1200px;margin:0 auto}',
      '.rg-guess .gs-opt{position:relative;display:flex;align-items:center;gap:12px;background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:12px 16px;text-align:left;min-height:var(--tap);transition:opacity .4s,transform .4s}',
      '.rg-guess .gs-opts.host .gs-opt{flex-wrap:wrap;padding:16px 20px;animation:gs-in .45s ease-out both}',
      '.rg-guess button.gs-opt{width:100%;min-height:64px;border-radius:20px}',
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
      '.rg-guess .gs-dots{display:flex;justify-content:center;gap:8px}',
      '.rg-guess .gs-dot{width:14px;height:14px;border-radius:50%;background:var(--line)}',
      '.rg-guess .gs-dot.on{background:var(--jade-btn)}',
      '.rg-guess .gs-dot.cur{box-shadow:0 0 0 3px var(--gold)}',
      '.rg-guess .gs-mine{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-weight:600}',
      '@keyframes gs-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion: reduce){.rg-guess .gs-opts.host .gs-opt{animation:none}.rg-guess .gs-opt.gs-true{transform:none}}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
