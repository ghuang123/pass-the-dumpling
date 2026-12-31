/* Fake or fact 真假难辨 — game room version (Fibbage style).
   The host shows a true fact with a blank; the leader reads it out loud. Everyone, the leader included, writes a
   believable FAKE answer on their own phone at the same time ("Lie for me 帮我编" lets the game write one).
   Typing the real answer earns nothing and asks for a different fake. Identical fakes merge (every author is credited).
   Then the fakes + the real answer (+ game decoys when fewer than 4 fakes) show on the host and every phone; everyone
   picks the one they think is REAL (your own fake is disabled). Reveal on the host: fakes that fooled nobody, then each
   fake that fooled people (+1 to its authors per person fooled), then the truth (+2 to each who found it).
   Picking a game decoy costs nothing. Who wrote what never leaves the host before the reveal. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'fakefacts';
  var FACT_MS = 12000, WRITE_SECS = 45, PICK_SECS = 25, FIRST_MS = 1500, GAP_MS = 1300, TRUTH_MS = 1900, DONE_MS = 15000;
  var MAX_LEN = 30, TARGET = 4; // fakes + game decoys shown beside the truth (when the data has enough decoys)

  function o(en, zh, py) { return { en: en, zh: zh, py: py }; }
  function d(en, zh) { return { en: en, zh: zh }; }
  var FALLBACK = [
    { fact: o('The only mammal that can truly fly is the ____.', '唯一真正会飞的哺乳动物是____。', 'Wéiyī zhēnzhèng huì fēi de bǔrǔ dòngwù shì ____.'),
      answer: o('bat', '蝙蝠', 'biānfú'), alt: ['bats'], decoys: [d('flying squirrel', '鼯鼠'), d('flying lemur', '鼯猴')] },
    { fact: o('Bamboo is actually a kind of ____.', '竹子其实是一种____。', 'Zhúzi qíshí shì yì zhǒng ____.'),
      answer: o('grass', '草', 'cǎo'), alt: [], decoys: [d('tree', '树'), d('vine', '藤')] }
  ];

  // The room rules card lives in data/room-rules.js. Guard: if that file didn't load, a minimal room entry keeps the
  // card from falling back to the one-phone "pass the phone" wording.
  if (PD) {
    PD.roomRules = PD.roomRules || {};
    if (!PD.roomRules[ID]) PD.roomRules[ID] = {
      steps: [{ en: 'Everyone, the leader too, writes a believable fake answer on their own phone, then picks the one they think is real.', zh: '每个人（包括主持人）在自己的手机上写一个像真的假答案，然后选出觉得是真的那个。' }],
      short: [{ en: 'Read the fact out loud, then everyone writes a fake and finds the real one.', zh: '大声读冷知识，然后每人写假答案，再找出真答案。' }],
      role: { leader: { en: 'You read the fact, then write a fake like everyone.', zh: '你读冷知识，然后和大家一样写假答案。' }, others: { en: 'Get ready to write a fake answer.', zh: '准备写一个假答案。' } }
    };
  }

  // ---------- text helpers ----------
  // Compare typed text ignoring case, spaces, punctuation, tone marks and a leading the/a/an.
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* old engine */ }
    s = s.replace(/[\u3000\s]+/g, ' ').trim().replace(/^(the|a|an) /, '');
    return s.replace(/[\s\u3000.,!?;:'"`~\-_()\[\]{}\/\\|@#$%^&*+=<>\u3002\uff01\uff1f\uff0c\u3001\uff1b\uff1a\u201c\u201d\u2018\u2019\uff08\uff09\u300a\u300b\u2014\u2026\u00b7]+/g, '');
  }
  function hasCJK(s) { return /[\u3400-\u9fff]/.test(String(s || '')); }
  function tidy(s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return (Array.from ? Array.from(s) : s.split('')).slice(0, MAX_LEN).join('').trim();
  }
  function realKeys(item) {
    var a = item.answer || {};
    return [a.en, a.zh, a.py].concat(item.alt || []).filter(function (x) { return x != null && String(x).trim(); }).map(norm).filter(Boolean);
  }
  function isReal(g, s) { var k = norm(s); return !!k && g.real.indexOf(k) >= 0; }
  function findFake(g, keys) {
    for (var i = 0; i < g.fakes.length; i++) {
      for (var j = 0; j < keys.length; j++) if (keys[j] && g.fakes[i].keys.indexOf(keys[j]) >= 0) return i;
    }
    return -1;
  }
  function addFake(api, pid, text, bi) {
    var g = api.g;
    var keys = bi ? [norm(bi.en), norm(bi.zh)].filter(Boolean) : [norm(text)];
    var i = findFake(g, keys);
    if (i >= 0) { if (g.fakes[i].authors.indexOf(pid) < 0) g.fakes[i].authors.push(pid); }
    else { g.fakes.push({ text: text, keys: keys, bi: bi || null, authors: [pid] }); i = g.fakes.length - 1; }
    g.fakeBy[pid] = i;
  }
  function names(api, ids) { return ids.map(api.name).join(' & '); }
  function seatSort(api, ids) {
    var seat = {};
    api.players.forEach(function (p, i) { seat[p.id] = i; });
    return ids.slice().sort(function (a, b) { return seat[a] - seat[b]; });
  }

  // ---------- steps ----------
  function beginWrite(api) {
    var g = api.g;
    if (g.step !== 'fact') return;
    api.clearTimer('fact');
    g.step = 'write';
    api.setTimer('write', api.secs(WRITE_SECS) * 1000);
    api.sfx('tap');
  }
  function allWritten(api) {
    var g = api.g, act = api.activeIds();
    return act.length > 0 && act.every(function (id) { return g.fakeBy[id] != null; });
  }
  function allPicked(api) {
    var g = api.g, act = api.activeIds();
    return act.length > 0 && act.every(function (id) { return g.picks[id] != null; });
  }

  // Style the truth and the decoys like the typed fakes: the dominant language, the same capitals, no stray "the".
  function styler(g) {
    var typed = g.fakes.filter(function (f) { return !f.bi; }).map(function (f) { return f.text; });
    var zh = typed.filter(hasCJK).length, en = typed.length - zh;
    var useZh = zh > en;
    var enT = typed.filter(function (t) { return !hasCJK(t) && /^[a-z0-9]/i.test(t); });
    var lower = enT.filter(function (t) { return /^[a-z]/.test(t); }).length;
    var upper = enT.filter(function (t) { return /^[A-Z]/.test(t); }).length;
    var article = enT.some(function (t) { return /^(the|a|an)\s/i.test(t); });
    return function (biItem) {
      var t = String((useZh ? biItem.zh : biItem.en) || biItem.en || biItem.zh || '').trim();
      if (hasCJK(t) || !enT.length) return t;
      if (!article) t = t.replace(/^(the|a|an)\s+/i, '');
      if (lower > upper) t = t.charAt(0).toLowerCase() + t.slice(1);
      else if (upper > lower) t = t.charAt(0).toUpperCase() + t.slice(1);
      return t;
    };
  }
  function toPick(api) {
    var g = api.g;
    if (g.step !== 'write') return;
    api.clearTimer('write');
    var style = styler(g);
    var opts = g.fakes.map(function (f, i) { return { kind: 'fake', ref: i, text: f.bi ? style(f.bi) : f.text }; });
    // game decoys (Fibbage's house lies) when fewer than TARGET fakes; never one a player already wrote
    var need = Math.max(0, TARGET - g.fakes.length);
    PD.shuffle(g.decoys).forEach(function (dc) {
      if (need <= 0 || !dc) return;
      var keys = [norm(dc.en), norm(dc.zh)].filter(Boolean);
      if (!keys.length || findFake(g, keys) >= 0 || keys.some(function (k) { return g.real.indexOf(k) >= 0; })) return;
      if (opts.some(function (op) { return keys.indexOf(norm(op.text)) >= 0; })) return;
      opts.push({ kind: 'decoy', text: style(dc) });
      need--;
    });
    opts.push({ kind: 'truth', text: style(g.item.answer) });
    g.options = PD.shuffle(opts); // shuffled once
    g.optOfFake = {};
    g.options.forEach(function (op, i) { if (op.kind === 'fake') g.optOfFake[op.ref] = i; });
    g.picks = {};
    g.step = 'pick';
    api.setTimer('pick', api.secs(PICK_SECS) * 1000);
    api.sfx('tap');
  }
  function toReveal(api) {
    var g = api.g;
    if (g.step !== 'pick') return;
    api.clearTimer('pick');
    function pickers(i) { return seatSort(api, Object.keys(g.picks).filter(function (pid) { return g.picks[pid] === i; })); }
    var nobody = [], fooled = [], truth = null;
    g.options.forEach(function (op, i) {
      var who = pickers(i);
      if (op.kind === 'truth') { truth = { kind: 'truth', opt: i, who: who }; return; }
      var row = { kind: op.kind, opt: i, who: who, authors: op.kind === 'fake' ? seatSort(api, g.fakes[op.ref].authors) : [] };
      (who.length ? fooled : nobody).push(row);
    });
    fooled.sort(function (a, b) { return a.who.length - b.who.length || a.opt - b.opt; });
    g.rev = [];
    if (nobody.length) g.rev.push({ kind: 'nobody', items: nobody });
    g.rev = g.rev.concat(fooled);
    g.rev.push(truth);
    g.shown = 0;
    g.step = 'reveal';
    api.setTimer('rev', FIRST_MS);
    api.sfx('drum');
  }
  function showNext(api) {
    var g = api.g;
    if (g.step !== 'reveal' || g.shown >= g.rev.length) return;
    var row = g.rev[g.shown];
    g.shown++;
    if (row.kind === 'fake') row.authors.forEach(function (a) { api.award(a, row.who.length); });
    if (row.kind === 'truth') row.who.forEach(function (pid) { api.award(pid, 2); });
    if (row.kind === 'truth') {
      api.sfx('reveal');
      g.step = 'points';
      api.setTimer('done', DONE_MS);
      return;
    }
    api.sfx(row.kind === 'nobody' ? 'skip' : 'good');
    api.setTimer('rev', g.shown === g.rev.length - 1 ? TRUTH_MS : GAP_MS);
    if (g.shown === g.rev.length - 1) api.sfx('drum');
  }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    var a = g.item.answer, lines = [];
    var truth = g.rev ? g.rev[g.rev.length - 1] : { who: [] };
    lines.push({ text: { en: 'Real answer: ' + a.en, zh: '真答案：' + (a.zh || a.en) }, pts: truth.who.length ? '+2 ' + truth.who.map(api.name).join(', ') : { en: 'Nobody found it', zh: '没人找到' } });
    (g.rev || []).forEach(function (r) {
      if (r.kind === 'nobody') {
        r.items.forEach(function (it) {
          var q = ' \u201c' + g.options[it.opt].text + '\u201d';
          lines.push({ text: it.kind === 'fake' ? { en: names(api, it.authors) + '\u2019s fake' + q + ' fooled nobody', zh: names(api, it.authors) + '的假答案' + q + '没骗到人' }
            : { en: 'The game\u2019s fake' + q + ' fooled nobody', zh: '游戏的假答案' + q + '没骗到人' } });
        });
      } else if (r.kind === 'fake') {
        var q2 = ' \u201c' + g.options[r.opt].text + '\u201d';
        lines.push({ text: { en: names(api, r.authors) + '\u2019s fake' + q2 + ' fooled ' + r.who.map(api.name).join(', '), zh: names(api, r.authors) + '的假答案' + q2 + '骗到了' + r.who.map(api.name).join('、') },
          pts: r.authors.map(function (id) { return '+' + r.who.length + ' ' + api.name(id); }).join(', ') });
      } else if (r.kind === 'decoy') {
        var q3 = ' \u201c' + g.options[r.opt].text + '\u201d';
        lines.push({ text: { en: 'The game\u2019s fake' + q3 + ' fooled ' + r.who.map(api.name).join(', '), zh: '游戏的假答案' + q3 + '骗到了' + r.who.map(api.name).join('、') }, pts: { en: 'no points', zh: '不算分' } });
      }
    });
    if (!g.rev) lines.push({ text: { en: 'No fakes came in this time.', zh: '这次没人写假答案。' } });
    var t = truth.who.length ? { en: 'The real answer: ' + a.en + '!', zh: '真答案：' + (a.zh || a.en) + '！' } : { en: 'Nobody found it! 😮', zh: '没人找到！😮' };
    api.finish({ title: t, lines: lines });
  }

  // My points this round (for my phone), from the revealed rows.
  function myOutcome(api, pid) {
    var g = api.g, out = { fooled: [], pts: 0, found: false, picked: null, pickedBy: null };
    (g.rev || []).slice(0, g.shown).forEach(function (r) {
      if (r.kind === 'fake' && r.authors.indexOf(pid) >= 0) { out.fooled = r.who; out.pts += r.who.length; }
      if (r.kind === 'truth' && r.who.indexOf(pid) >= 0) { out.found = true; out.pts += 2; }
    });
    var p = g.picks ? g.picks[pid] : null;
    if (p != null) {
      var op = g.options[p];
      out.picked = op.text;
      if (op.kind === 'fake') out.pickedBy = seatSort(api, g.fakes[op.ref].authors);
      if (op.kind === 'decoy') out.pickedBy = 'game';
    }
    return out;
  }
  function revRow(api, r) {
    var g = api.g;
    if (r.kind === 'nobody') return { kind: 'nobody', items: r.items.map(function (it) { return { kind: it.kind, text: g.options[it.opt].text, authors: it.authors }; }) };
    if (r.kind === 'truth') return { kind: 'truth', answer: g.item.answer, who: r.who };
    return { kind: r.kind, text: g.options[r.opt].text, authors: r.authors, who: r.who };
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Fake or fact', zh: '真假难辨', py: 'zhēn jiǎ nán biàn' },
    blurb: { en: 'Everyone writes a fake answer on their phone, then hunts for the real one.', zh: '每人用手机写一个假答案，再找出真答案。' },
    color: '#00a6c8',
    minPlayers: 3,

    start: function (api) {
      var list = (api.data && Array.isArray(api.data.facts) && api.data.facts.length) ? api.data.facts : FALLBACK;
      var it = api.draw(list, 'facts', 1)[0];
      if (!it || !it.fact || !it.answer || !it.answer.en) it = FALLBACK[Math.floor(Math.random() * FALLBACK.length)];
      var g = api.g;
      g.item = {
        fact: { en: it.fact.en || '', zh: it.fact.zh || '', py: it.fact.py || '' },
        answer: { en: it.answer.en || '', zh: it.answer.zh || '', py: it.answer.py || '' }
      };
      g.real = realKeys(it);
      g.decoys = (Array.isArray(it.decoys) ? it.decoys : []).filter(function (x) { return x && (x.en || x.zh); })
        .map(function (x) { return { en: x.en || '', zh: x.zh || '' }; });
      g.fakes = [];      // [{text, keys, bi, authors}]
      g.fakeBy = {};     // pid -> fake index (secret)
      g.warned = {};     // pid -> times they typed the real answer
      g.rude = {};
      g.step = 'fact';
      api.setTimer('fact', FACT_MS);
    },

    // Someone dropped or sat out: if everyone still here has written / picked, go on now.
    onPlayers: function (api) {
      var g = api.g;
      if (g.step === 'write' && allWritten(api)) return toPick(api);
      if (g.step === 'pick' && allPicked(api)) return toReveal(api);
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      if (!api.inGame(pid)) return;
      if (a === 'begin' && pid === api.leader.id) return beginWrite(api);
      if ((a === 'write' || a === 'lie') && g.step === 'write' && g.fakeBy[pid] == null) {
        if (a === 'lie') {
          // the game writes one: a decoy nobody has used yet (any decoy if all are taken: it merges)
          var free = g.decoys.filter(function (dc) {
            var keys = [norm(dc.en), norm(dc.zh)].filter(Boolean);
            return keys.length && findFake(g, keys) < 0 && !keys.some(function (k) { return g.real.indexOf(k) >= 0; });
          });
          var pool = free.length ? free : g.decoys.filter(function (dc) { return !isReal(g, dc.en) && !isReal(g, dc.zh); });
          if (!pool.length) return;
          var dc = pool[Math.floor(Math.random() * pool.length)];
          addFake(api, pid, dc.en || dc.zh, { en: dc.en || dc.zh, zh: dc.zh || dc.en });
        } else {
          var text = tidy(v);
          if (!text) return;
          if (!PDR.cleanText(text)) { g.rude[pid] = (g.rude[pid] || 0) + 1; return; }
          delete g.rude[pid];
          if (isReal(g, text)) { g.warned[pid] = (g.warned[pid] || 0) + 1; api.sfx('skip'); return; } // no points, write a fake
          addFake(api, pid, text, null);
        }
        api.sfx('tap');
        if (allWritten(api)) toPick(api);
        return;
      }
      if (a === 'pick' && g.step === 'pick' && g.picks[pid] == null) {
        var i = parseInt(v, 10);
        if (!(i >= 0 && i < g.options.length) || String(i) !== String(v).trim()) return;
        var mine = g.fakeBy[pid];
        if (mine != null && g.optOfFake[mine] === i) return; // can't pick your own fake
        g.picks[pid] = i;
        api.sfx('tap');
        if (allPicked(api)) toReveal(api);
        return;
      }
      if (a === 'next' && pid === api.leader.id && g.step === 'points') return finish(api);
    },

    onTimer: function (api, name) {
      if (name === 'fact') return beginWrite(api);
      if (name === 'write') return toPick(api);
      if (name === 'pick') return toReveal(api);
      if (name === 'rev') return showNext(api);
      if (name === 'done') return finish(api);
    },

    // Public. Before the reveal: the fact, who has written / picked (not what), and the options as plain text only.
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, fact: g.item.fact };
      if (g.step === 'fact') v.endAt = api.timerEnd('fact');
      if (g.step === 'write' || g.step === 'pick') {
        v.endAt = api.timerEnd(g.step);
        v.expected = api.players.map(function (p) { return p.id; });
        v.active = api.activeIds();
        v.done = g.step === 'write' ? Object.keys(g.fakeBy) : Object.keys(g.picks);
      }
      if (g.step === 'pick') v.options = g.options.map(function (op) { return op.text; });
      if (g.step === 'reveal' || g.step === 'points') {
        v.rows = g.rev.slice(0, g.shown).map(function (r) { return revRow(api, r); });
        v.anyPicks = Object.keys(g.picks || {}).length > 0;
        v.left = g.rev.length - g.shown;
      }
      if (g.step === 'points') { v.endAt = api.timerEnd('done'); v.points = api.points(); }
      return v;
    },

    // Private: only this phone's own fake and own pick.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, fact: g.item.fact, leader: isL, leaderName: api.leader.name };
      if (g.step === 'fact') v.endAt = api.timerEnd('fact');
      if (g.step === 'write') {
        v.endAt = api.timerEnd('write');
        var fi = g.fakeBy[pid];
        if (fi != null) {
          var f = g.fakes[fi];
          v.myFake = f.bi ? f.bi : { en: f.text };
          v.lied = !!f.bi;
          v.waiting = api.activeIds().filter(function (id) { return g.fakeBy[id] == null; }).length;
        } else {
          v.need = 'write';
          v.warned = g.warned[pid] || 0;
          v.rude = !!g.rude[pid];
          v.canLie = g.decoys.length > 0;
          v.buzz = 'ffwrite' + v.warned;
        }
      }
      if (g.step === 'pick') {
        v.endAt = api.timerEnd('pick');
        v.options = g.options.map(function (op) { return op.text; });
        var mf = g.fakeBy[pid];
        v.mine = mf != null ? g.optOfFake[mf] : -1;
        v.myPick = g.picks[pid] != null ? g.picks[pid] : -1;
        if (v.myPick < 0) { v.need = 'pick'; v.buzz = 'ffpick'; }
        else v.waiting = api.activeIds().filter(function (id) { return g.picks[id] == null; }).length;
      }
      if (g.step === 'points') {
        var m = myOutcome(api, pid);
        v.out = m;
        v.answer = g.item.answer;
        v.wrote = g.fakeBy[pid] != null;
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-fakefacts host-game">';
      function who(ids) { return ids.map(function (id) { return R.esc(R.name(id)); }).join(' & '); }
      function avs(ids, size) { return '<span class="ff-avs">' + ids.map(function (id) { return R.av(id, size || 's'); }).join('') + '</span>'; }
      function ticks(label) {
        return '<div class="hg-count">' + label + PD.L(': ', '：') + '<b>' + v.done.length + '</b> / ' + v.active.length + '</div>' +
          '<div class="av-row">' + v.expected.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm') +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '…') + '</span></div>';
          }).join('') + '</div>';
      }
      var big = v.step === 'fact' || v.step === 'write';
      h += '<div class="hg-prompt card ff-fact">' + R.bi(v.fact, big ? 'xl' : 'l') + '</div>';
      if (v.step === 'fact') {
        h += R.cue('📢', R.esc(R.leaderName()) + ' reads it out loud', R.esc(R.leaderName()) + '大声读出来', 'hg-line') +
          '<div class="hg-line muted" aria-label="' + PD.L('Everyone writes a fake answer for the blank. Writing opens in', '每人给空白处写一个假答案，马上开始写') + '">✍️ 🤫 ⏱️ ' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'write') {
        h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">✍️</span> ' + PD.L('Write a fake 🤫', '写假答案') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          ticks(PD.L('Fakes in', '已写'));
      } else if (v.step === 'pick') {
        h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">🔍</span> ' + PD.L('Find the real one', '哪个是真的？') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="ff-opts-host">' + v.options.map(function (t) { return '<div class="ff-opt-host">' + R.esc(t) + '</div>'; }).join('') + '</div>' +
          ticks(PD.L('Picks in', '已选'));
      } else {
        h += '<div class="ff-rows">' + v.rows.map(function (r, i) {
          var pop = v.step === 'reveal' && i === v.rows.length - 1 ? ' pop' : '';
          if (r.kind === 'nobody') {
            return '<div class="ff-row none' + pop + ('"><div class="ff-lbl">' + PD.L('Fooled nobody', '没骗到人') + '</div><div class="ff-nob">') + r.items.map(function (it) {
              return '<span class="ff-nob-i">\u201c' + R.esc(it.text) + '\u201d <small>' + (it.kind === 'fake' ? avs(it.authors) + who(it.authors) : '🥟 ' + PD.L('the game', '游戏')) + '</small></span>';
            }).join('') + '</div></div>';
          }
          if (r.kind === 'truth') {
            return '<div class="ff-row real' + pop + ('"><div class="ff-tag">✓ ' + PD.L('THE REAL ANSWER', '真答案') + '</div>') + R.bi(r.answer, 'l') +
              '<div class="ff-pts">' + (r.who.length ? avs(r.who) + PD.L(' +2 each: ', ' 各+2：') + who(r.who) : (v.anyPicks ? ('😮 ' + PD.L('Nobody found it!', '没人猜对！')) : ('⏰ ' + PD.L('No picks', '没人来得及选')))) + '</div></div>';
          }
          var game = r.kind === 'decoy';
          return '<div class="ff-row fake' + pop + '"><div class="ff-by">' + (game ? ('🥟 ' + PD.L('The game\u2019s fake', '游戏的假答案')) : avs(r.authors, 'm') + '<b>' + who(r.authors) + '</b>' + PD.L('\u2019s fake', '的假答案')) + '</div>' +
            '<div class="ff-fake">\u201c' + R.esc(r.text) + '\u201d</div>' +
            '<div class="ff-fooled">' + PD.L('fooled ', '骗到了 ') + avs(r.who) + ' ' + who(r.who) + '</div>' +
            '<div class="ff-pts">' + (game ? PD.L('0 · no points', '0 · 不算分') : r.authors.map(function (id) { return '+' + r.who.length + ' ' + R.esc(R.name(id)); }).join(' · ')) + '</div></div>';
        }).join('') + '</div>';
        if (v.step === 'reveal') h += '<div class="hg-drum">' + (v.left === 1 ? ('🥁 ' + PD.L('The real one…', '真答案是…')) : ('🥁 😈 ' + PD.L('Who fooled whom?', '谁骗了谁'))) + '</div>';
        if (v.step === 'points') h += R.ptsChips(v.points) + '<div class="hg-line muted"><span aria-label="' + PD.L('Next in', '马上继续') + '">⏭ ⏱️</span> ' + R.timer(v.endAt) + '</div>';
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-fakefacts phone-game">';
      var fact = '<div class="card ph-prompt ff-fact">' + R.bi(v.fact, 'm') + '</div>';
      if (v.step === 'fact') {
        h += fact;
        if (v.leader) h += R.cue('📢', 'Read it out', '大声读', 'ph-task') + R.gbtn(('✍️ ' + PD.L('Start writing', '开始写')), 'begin', '', 'primary wide');
        else h += R.lookUp('📢 ' + R.esc(v.leaderName) + ' · ✍️ 🤫');
      } else if (v.step === 'write') {
        h += fact;
        if (v.need === 'write') {
          h += R.mascot('shh', 'mascot xs') + R.cue('✍️', 'Write a fake 🤫', '写假答案', 'ph-task');
          if (v.warned) h += ('<div class="ff-warn" role="status" aria-label="' + PD.L('That\u2019s the real answer! No points for that. Write a different, fake one.', '那是真答案！写它不得分。换一个假的。') + '">⚠️ ' + PD.L('That\u2019s the real answer! Write a fake', '那是真答案！换一个假的') + '</div>');
          var key = 'ff' + v.warned;
          h += '<form class="wish-form ff-form" data-form="g:write"><textarea name="v" data-keep="' + key + '" maxlength="' + MAX_LEN + '" rows="2" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="' + PD.L('Type in English or Chinese', '中文或英文都可以') + '" aria-label="' + PD.L('Your fake answer', '你的假答案') + '"></textarea>' +
            '<div class="count-small"><span data-count-for="' + key + '">0</span> / ' + MAX_LEN + '</div>' +
            '<div class="form-msg" role="status">' + (v.rude ? PD.L('Try another word 🙂', '换个词吧 🙂') : R.esc(R.ui.msg || '')) + '</div>' +
            ('<button type="submit" class="btn gold wide">🔒 ' + PD.L('Lock it in', '提交') + '</button></form>');
          if (v.canLie) h += R.gbtn(('🎲 ' + PD.L('Lie for me', '帮我编')), 'lie', '', 'ghost wide');
        } else {
          h += R.locked(PD.L('Fake locked in ✓', '已提交'), '😈 \u201c' + R.esc(PD.t(v.myFake)) + '\u201d' + (v.lied ? ' 🎲' : '')) +
            '<div class="muted center">' + (v.waiting ? '⏳ ' + v.waiting : '✅ ' + PD.L('All in!', '都好了！')) + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'pick') {
        h += fact;
        if (v.need === 'pick') {
          h += R.cue('🔍', 'Find the real one', '哪个是真的？', 'ph-task') + '<div class="ff-opts">' + v.options.map(function (t, i) {
            var mine = i === v.mine;
            return '<button type="button" class="choice ff-opt' + (mine ? ' mine' : '') + '" data-act="g:pick" data-v="' + i + '"' + (mine ? ' disabled' : '') + '>' +
              '<span class="choice-n">' + R.esc(t) + (mine ? ' <small>' + PD.L('(yours)', '（你的）') + '</small>' : '') + '</span></button>';
          }).join('') + '</div>';
        } else {
          h += R.locked(PD.L('Pick locked ✓', '已选好'), '🔍 \u201c' + R.esc(v.options[v.myPick]) + '\u201d') +
            '<div class="muted center">' + (v.waiting ? '⏳ ' + v.waiting : '✅ ' + PD.L('All in!', '都好了！')) + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'reveal') {
        h += R.lookUp('😈 🥁');
      } else if (v.step === 'points') {
        var m = v.out;
        var by = m.pickedBy === 'game' ? PD.L('the game\u2019s fake', '游戏的假答案') : (m.pickedBy ? m.pickedBy.map(function (id) { return R.esc(R.name(id)); }).join(' & ') + PD.L('\u2019s fake', '的假答案') : '');
        h += ('<div class="card ff-ans"><div class="ff-tag">✓ ' + PD.L('The real answer', '真答案') + '</div>') + R.bi(v.answer, 'm') + '</div>' +
          '<div class="ph-result ' + (m.pts ? 'good' : '') + '">' +
          R.ptsBig(m.pts) +
          (m.picked == null ? '<div>🔍 —</div>' : m.found ? '<div>🎯 ' + PD.L('Found it!', '找到了！') + ' <b>+2</b> ✓</div>' : '<div>🔍 \u201c' + R.esc(m.picked) + '\u201d: ' + by + '</div>') +
          (v.wrote ? '<div>😈 ' + (m.fooled.length ? m.fooled.map(function (id) { return R.esc(R.name(id)); }).join(', ') + ' <b>+' + m.fooled.length + '</b>' : '0') + '</div>' : '') + '</div>';
        if (v.leader) h += R.gbtn(('⏭ ' + PD.L('Next', '下一步')), 'next', '', 'gold wide');
      }
      return h + '</div>';
    },

    css: [
      '.rg-fakefacts .ff-fact{overflow-wrap:anywhere}',
      '.rg-fakefacts .ff-warn{background:var(--butter);color:var(--ink);border:3px solid var(--gold);border-radius:var(--radius);padding:12px 14px;font-weight:700;line-height:1.35}',
      '.rg-fakefacts .ff-form textarea{min-height:72px}',
      '.rg-fakefacts .ff-opts{display:flex;flex-direction:column;gap:10px;width:100%}',
      '.rg-fakefacts .ff-opt{width:100%;justify-content:flex-start;text-align:left;overflow-wrap:anywhere}',
      '.rg-fakefacts .ff-opt.mine{opacity:1;cursor:default;background:var(--surface-2);box-shadow:inset 0 0 0 2.5px var(--ink-soft)}', /* your own fake: readable (ink on surface-2), marked "(yours)", not tappable */
      '.rg-fakefacts .ff-opts-host{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;width:100%;max-width:1200px;margin:0 auto}',
      '.rg-fakefacts .ff-opt-host{background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:14px 20px;font:700 var(--host-name) var(--font-head);text-align:center;overflow-wrap:anywhere}',
      '.rg-fakefacts .ff-rows{display:flex;flex-direction:column;gap:12px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-fakefacts .ff-row{background:var(--surface);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:12px 20px;font-size:var(--host-body);overflow-wrap:anywhere}',
      '.rg-fakefacts .ff-row.none{background:var(--surface-2);color:var(--ink-soft)}',
      '.rg-fakefacts .ff-lbl{font-weight:800}',
      '.rg-fakefacts .ff-nob{display:flex;flex-wrap:wrap;gap:8px 20px}',
      '.rg-fakefacts .ff-nob-i small{font-size:.8em}',
      '.rg-fakefacts .ff-by{display:flex;align-items:center;gap:8px;font-weight:700}',
      '.rg-fakefacts .ff-fake{font:700 var(--host-name) var(--font-head);color:var(--red-dark)}',
      '.rg-fakefacts .ff-fooled{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.rg-fakefacts .ff-avs{display:inline-flex;gap:2px;align-items:center;vertical-align:middle}',
      '.rg-fakefacts .ff-pts{font-weight:800;color:var(--good-text)}',
      '.rg-fakefacts .ff-row.real{background:var(--good-bg);box-shadow:0 0 0 4px var(--jade) inset,var(--shadow-sm)}',
      '.rg-fakefacts .ff-tag{font-weight:900;color:var(--good-text);letter-spacing:.02em}',
      '.rg-fakefacts .ff-ans{text-align:center}',
      '.rg-fakefacts.phone-game .ff-row{font-size:var(--phone-body)}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
