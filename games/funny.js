/* Funniest answer 最搞笑答案 — game room version (Quiplash style, everyone has a phone).
   The leader first picks how to play (12 s, then "Everyone writes" starts by itself; the VIP can pick for a stuck leader):
   - Everyone writes (default): see the block comment above the "A" module below (round 1 head to head with up to
     4 prompts and 8 writers, then the "Last laugh 最后一笑" final where everyone writes and has 3 votes, ×2 points).
   - Quick head to head (classic, module "Q"): M = min(3, floor(N/2)) matchups. 2M writers (the leader always writes;
     the rest rotate across the night) each get one prompt shared with one opponent and write at the same time
     on their own phones. Then, matchup by matchup, the host shows the prompt and the two answers as A/B with no
     names, everyone who didn't write that prompt votes on their phone, and the host reveals votes and authors.
     Points: +1 per vote. Sweep (every vote, 2+ voters) +2. Jinx (identical answers) 0 for both.
     An unchanged "Need an idea?" answer earns half (rounded down). A writer with no answer shows "(no answer)"
     and the other answer gets every voter's vote, without the sweep bonus.
   Secrets: an answer goes only to its own writer's phone until its matchup's vote; authors (and who voted for
   what) stay off every view until that matchup's reveal; a ballot goes only to its own voter. */
(function (root) {
  'use strict';
  var PDR = root.PDR;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'funny';
  var WRITE_SECS = 60, VOTE_SECS = 25, DRUM_MS = 1600, REVEAL_MS = 12000, MAX = 60;

  var FALLBACK = [
    { en: 'The worst thing to bring to a picnic', zh: '野餐时最不该带的东西', py: 'Yěcān shí zuì bù gāi dài de dōngxi' },
    { en: 'What the dog is thinking during dinner', zh: '吃饭时狗狗在想什么', py: 'Chīfàn shí gǒugou zài xiǎng shénme' },
    { en: 'A terrible name for a noodle shop', zh: '面馆最糟糕的店名', py: 'Miànguǎn zuì zāogāo de diànmíng' }
  ];
  // "Need an idea?" answers: short. Each phone gets them in its own language (one language per screen).
  var IDEA_ITEMS = [
    { en: 'A dancing dumpling', zh: '跳舞的饺子' },
    { en: 'Grandma\'s slippers', zh: '奶奶的拖鞋' },
    { en: 'Way too much soy sauce', zh: '酱油太多了' },
    { en: 'A karaoke machine', zh: '卡拉OK机' },
    { en: 'Stinky tofu', zh: '臭豆腐' },
    { en: 'A very confused panda', zh: '一只很迷茫的熊猫' },
    { en: 'Free bubble tea forever', zh: '永远免费的奶茶' },
    { en: 'Socks with sandals', zh: '袜子配凉鞋' },
    { en: 'A tiny angry chicken', zh: '一只生气的小鸡' },
    { en: 'Fifty plastic bags', zh: '五十个塑料袋' },
    { en: 'A nap that lasts all year', zh: '睡一整年的午觉' },
    { en: 'Uncle\'s dad jokes', zh: '舅舅的冷笑话' },
    { en: 'One more bowl of rice', zh: '再来一碗饭' },
    { en: 'A rice cooker with feelings', zh: '有感情的电饭锅' },
    { en: 'The TV remote, again', zh: '又是遥控器' },
    { en: 'Mahjong at midnight', zh: '半夜打麻将' },
    { en: 'A goldfish wearing sunglasses', zh: '戴墨镜的金鱼' },
    { en: 'Too many red envelopes', zh: '红包太多了' }
  ];
  // The idea texts in the current language (the phone that asked, or the host's for a stand-in joke).
  function ideas() { return IDEA_ITEMS.map(function (x) { return PD.t ? PD.t(x) : x.en; }); }

  function chars(s) { return Array.from ? Array.from(String(s || '')) : String(s || '').split(''); }
  function tidy(s) {
    var t = String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim();
    return chars(t).slice(0, MAX).join('').trim();
  }
  // Jinx compare: ignore case, spaces and punctuation (English and Chinese).
  function jinxKey(s) {
    return String(s || '').toLowerCase()
      .replace(/[\s\u3000.,!?;:'"()\-\u2018\u2019\u201c\u201d\u3002\uff0c\uff01\uff1f\uff1b\uff1a\u3001\uff08\uff09~\u2026]+/g, '');
  }
  // Pure scoring (same rules as the one-phone build). cards: [{n, idea}] in display order.
  function scoreFunny(cards, jinx, noSweep) {
    if (jinx) return { gain: [0, 0], sweep: false, tie: false, jinx: true, winIdx: -1 };
    var total = cards[0].n + cards[1].n;
    var tie = cards[0].n === cards[1].n;
    var winIdx = tie ? -1 : (cards[0].n > cards[1].n ? 0 : 1);
    var sweep = !noSweep && !tie && total >= 2 && Math.max(cards[0].n, cards[1].n) === total;
    var gain = cards.map(function (c, i) {
      var g = c.n + (sweep && i === winIdx ? 2 : 0);
      if (c.idea) g = Math.max(0, Math.floor(g / 2));
      return g;
    });
    return { gain: gain, sweep: sweep, tie: tie, jinx: false, winIdx: winIdx };
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function ids(list) { return list.map(function (p) { return p.id; }); }

  // ---------- setup ----------
  function pickWriters(api, M) {
    var act = api.activeIds();
    var others = ids(api.others);
    var activeOthers = others.filter(function (id) { return act.indexOf(id) >= 0; });
    var need = 2 * M - 1;
    // rotate across the night: api.draw keeps a night-long "used" list under this key and resets when everyone has had a go
    var pool = activeOthers.length >= need ? activeOthers : others;
    var picked = api.draw(pool, 'funny:writers', need).slice(0, need);
    if (picked.length < need) others.forEach(function (id) { if (picked.length < need && picked.indexOf(id) < 0) picked.push(id); });
    return [api.leader.id].concat(shuffle(picked));
  }

  function enterWrite(api) {
    var g = api.g;
    g.step = 'write';
    api.setTimer('write', api.secs(WRITE_SECS) * 1000);
    api.sfx('tap');
  }
  function writersAllIn(api) {
    var g = api.g, act = api.activeIds();
    var live = g.writers.filter(function (id) { return act.indexOf(id) >= 0; });
    return live.length > 0 && live.every(function (id) { return !!g.ans[id]; });
  }
  function endWrite(api) {
    var g = api.g;
    if (g.step !== 'write') return;
    api.clearTimer('write');
    g.cur = 0;
    api.sfx('end');
    openMatchup(api);
  }

  // ---------- one matchup ----------
  function voterIds(api, m) { return ids(api.players).filter(function (id) { return m.w.indexOf(id) < 0; }); }
  function shownAuthors(m) { return [m.w[m.order[0]], m.w[m.order[1]]]; }
  function shownAnswers(g, m) {
    return shownAuthors(m).map(function (id) { return g.ans[id] ? g.ans[id].text : null; });
  }

  function openMatchup(api) {
    var g = api.g, m = g.mu[g.cur];
    if (!m) return finish(api);
    m.ballots = {};
    var a = shownAnswers(g, m);
    if (a[0] && a[1]) {
      var k0 = jinxKey(a[0]);
      if (k0 && k0 === jinxKey(a[1])) return reveal(api, 'jinx');
      g.step = 'vote';
      api.setTimer('vote', api.secs(VOTE_SECS) * 1000);
      api.sfx('tap');
      return;
    }
    // one or both missed the timer: no vote needed
    return reveal(api, a[0] || a[1] ? 'default' : 'none');
  }
  function votersAllIn(api) {
    var g = api.g, m = g.mu[g.cur], act = api.activeIds();
    var live = voterIds(api, m).filter(function (id) { return act.indexOf(id) >= 0; });
    return live.length > 0 && live.every(function (id) { return m.ballots[id] != null; });
  }
  function endVote(api) {
    var g = api.g;
    if (g.step !== 'vote') return;
    api.clearTimer('vote');
    g.step = 'drum';
    api.setTimer('drum', DRUM_MS);
    api.sfx('drum');
  }
  function reveal(api, kind) {
    var g = api.g, m = g.mu[g.cur];
    api.clearTimer('vote'); api.clearTimer('drum');
    var authors = shownAuthors(m);
    var cards = authors.map(function (id) { return { n: 0, idea: !!(g.ans[id] && g.ans[id].idea) }; });
    var noSweep = false;
    if (kind === 'vote') {
      Object.keys(m.ballots).forEach(function (v) { var k = m.ballots[v]; if (cards[k]) cards[k].n++; });
    } else if (kind === 'default') {
      // the answer that came in gets every voter's vote, no sweep bonus
      var k = g.ans[authors[0]] ? 0 : 1;
      cards[k].n = voterIds(api, m).filter(function (id) { return api.isActive(id); }).length;
      noSweep = true;
    }
    var S = kind === 'none' ? { gain: [0, 0], sweep: false, tie: false, jinx: false, winIdx: -1 } : scoreFunny(cards, kind === 'jinx', noSweep);
    m.res = {
      kind: kind, n: [cards[0].n, cards[1].n], idea: [cards[0].idea, cards[1].idea],
      gain: S.gain, sweep: S.sweep, tie: S.tie && kind === 'vote' && cards[0].n > 0, winIdx: S.winIdx
    };
    authors.forEach(function (id, i) { if (S.gain[i]) api.award(id, S.gain[i]); });
    g.step = 'reveal';
    api.setTimer('next', REVEAL_MS);
    api.sfx(kind === 'jinx' || kind === 'none' ? 'skip' : 'reveal');
  }
  function nextMatchup(api) {
    var g = api.g;
    if (g.step !== 'reveal') return;
    api.clearTimer('next');
    g.cur++;
    if (g.cur >= g.mu.length) return finish(api);
    openMatchup(api);
  }

  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    api.clearTimer('write'); api.clearTimer('vote'); api.clearTimer('drum'); api.clearTimer('next');
    var lines = [];
    g.mu.forEach(function (m, i) {
      var r = m.res, au = shownAuthors(m);
      var tag = (g.mu.length > 1 ? 'Prompt ' + (i + 1) + ': ' : ''), tz = (g.mu.length > 1 ? '第' + (i + 1) + '题：' : '');
      var a0 = api.name(au[0]), a1 = api.name(au[1]);
      if (!r) { lines.push({ text: { en: tag + a0 + ' vs ' + a1 + ': not played', zh: tz + a0 + '对' + a1 + '：没玩' }, pts: '' }); return; }
      if (r.kind === 'jinx') { lines.push({ text: { en: tag + 'Jinx! ' + a0 + ' & ' + a1 + ' wrote the same answer', zh: tz + '撞答案！' + a0 + '和' + a1 + '写了一样的答案' }, pts: { en: 'no points', zh: '没有分' } }); return; }
      if (r.kind === 'none') { lines.push({ text: { en: tag + 'No answers from ' + a0 + ' or ' + a1, zh: tz + a0 + '和' + a1 + '都没写答案' }, pts: '' }); return; }
      var order = r.winIdx === 1 ? [1, 0] : [0, 1];
      var ans = [g.ans[au[0]], g.ans[au[1]]];
      order.forEach(function (k) {
        var who = api.name(au[k]);
        var txt = ans[k] ? '"' + ans[k].text + '"' : '(no answer)', txtZh = ans[k] ? '“' + ans[k].text + '”' : '（没有答案）';
        lines.push({
          text: { en: tag + who + ': ' + txt + ' (' + r.n[k] + ' vote' + (r.n[k] === 1 ? '' : 's') +
            (r.sweep && k === r.winIdx ? ', sweep +2' : '') + (r.idea[k] && ans[k] ? ', idea answer: half' : '') + ')',
            zh: tz + who + '：' + txtZh + '（' + r.n[k] + '票' + (r.sweep && k === r.winIdx ? '，全票通过 +2' : '') + (r.idea[k] && ans[k] ? '，用了提示：减半' : '') + '）' },
          pts: r.gain[k] ? '+' + r.gain[k] + ' ' + who : ''
        });
      });
    });
    var pts = api.points(), best = null, top = 0;
    Object.keys(pts).forEach(function (id) { if (pts[id] > top) { top = pts[id]; best = id; } else if (pts[id] === top) best = null; });
    api.finish({ title: best ? { en: api.name(best) + ' is the funniest!', zh: api.name(best) + '最搞笑！' } : { en: 'Funniest answer', zh: '最搞笑答案' }, lines: lines });
  }

  // ---------- Quick head to head (the classic mode, unchanged) ----------
  var Q = {
    start: function (api) {
      var g = api.g;
      var N = Math.max(api.activeIds().length, 0) || api.players.length;
      var M = Math.max(1, Math.min(3, Math.floor(Math.min(N, api.players.length) / 2)));
      var writers = pickWriters(api, M);
      var list = (api.data && Array.isArray(api.data.funny) && api.data.funny.length) ? api.data.funny : FALLBACK;
      var prompts = api.draw(list, ID, M);
      while (prompts.length < M) prompts.push(FALLBACK[prompts.length % FALLBACK.length]);
      g.writers = writers;
      g.mu = [];
      for (var i = 0; i < M; i++) {
        var p = prompts[i];
        g.mu.push({ p: { en: p.en, zh: p.zh || '', py: p.py || '' }, w: [writers[2 * i], writers[2 * i + 1]], order: Math.random() < 0.5 ? [0, 1] : [1, 0], ballots: {}, res: null });
      }
      g.mu = shuffle(g.mu); // the leader's matchup isn't always first
      g.ans = {};
      g.ideas = {};
      g.bad = {};
      g.cur = -1;
      enterWrite(api);
    },

    // Someone dropped or sat out: if everyone still here has written / voted, go on now.
    onPlayers: function (api) {
      var g = api.g;
      var act = api.activeIds();
      function noneLeft(list) { return !list.some(function (id) { return act.indexOf(id) >= 0; }); }
      if (g.step === 'write' && (writersAllIn(api) || noneLeft(g.writers))) return endWrite(api);
      if (g.step === 'vote' && g.mu[g.cur] && (votersAllIn(api) || noneLeft(voterIds(api, g.mu[g.cur])))) return endVote(api); // the only voter left: no one to wait for
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      if (g.finished || !api.inGame(pid)) return;
      if (a === 'idea' && g.step === 'write' && g.writers.indexOf(pid) >= 0 && !g.ans[pid]) {
        var mine = g.mu.filter(function (m) { return m.w.indexOf(pid) >= 0; })[0];
        var opp = mine ? mine.w[mine.w[0] === pid ? 1 : 0] : null;
        var prev = g.ideas[pid] ? g.ideas[pid].text : null;
        var oppIdea = opp && g.ideas[opp] ? g.ideas[opp].text : null;
        var IDEAS = ideas();
        var pool = IDEAS.filter(function (t) { return t !== prev && t !== oppIdea; });
        var t = pool[Math.floor(Math.random() * pool.length)] || IDEAS[0];
        g.ideas[pid] = { text: t, k: ((g.ideas[pid] && g.ideas[pid].k) || 0) + 1 };
        g.bad[pid] = false;
        return;
      }
      if (a === 'write' && g.step === 'write' && g.writers.indexOf(pid) >= 0 && !g.ans[pid]) {
        var text = tidy(v);
        if (!text) return;
        if (PDR.cleanText && !PDR.cleanText(text)) { g.bad[pid] = true; return; }
        var idea = !!(g.ideas[pid] && text === tidy(g.ideas[pid].text));
        g.ans[pid] = { text: text, idea: idea };
        g.bad[pid] = false;
        api.sfx('good');
        if (writersAllIn(api)) endWrite(api);
        return;
      }
      if (a === 'vote' && g.step === 'vote') {
        var m = g.mu[g.cur];
        if (!m || m.w.indexOf(pid) >= 0 || m.ballots[pid] != null) return; // writers can't vote; votes are final
        if (v !== '0' && v !== '1' && v !== 0 && v !== 1) return;
        m.ballots[pid] = +v;
        api.sfx('tap');
        if (votersAllIn(api)) endVote(api);
        return;
      }
      if (a === 'next' && pid === api.leader.id && g.step === 'reveal' && String(v) === String(g.cur)) return nextMatchup(api);
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (g.finished) return;
      if (name === 'write') return endWrite(api);
      if (name === 'vote') return endVote(api);
      if (name === 'drum' && g.step === 'drum') return reveal(api, 'vote');
      if (name === 'next') return nextMatchup(api);
    },

    // Public (the big screen). Answers only for the current matchup from its vote step; authors only at its reveal.
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, total: g.mu.length, idx: g.cur };
      if (g.step === 'write') {
        v.endAt = api.timerEnd('write');
        v.writers = g.writers.slice();
        v.done = g.writers.filter(function (id) { return !!g.ans[id]; });
        v.active = api.activeIds();
        return v;
      }
      var m = g.mu[g.cur];
      if (!m) return v;
      v.prompt = m.p;
      v.answers = shownAnswers(g, m);
      if (g.step === 'vote') {
        v.endAt = api.timerEnd('vote');
        v.expected = voterIds(api, m);
        v.voted = Object.keys(m.ballots);
        v.active = api.activeIds();
      }
      if (g.step === 'reveal' && m.res) {
        v.authors = shownAuthors(m);
        v.res = m.res;
        v.endAt = api.timerEnd('next');
        v.last = g.cur >= g.mu.length - 1;
      }
      return v;
    },

    // Private: this phone's own prompt and answer while writing; the current pair (no names) while voting; own ballot.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, total: g.mu.length, idx: g.cur };
      if (g.step === 'write') {
        v.endAt = api.timerEnd('write');
        var mine = g.mu.filter(function (m) { return m.w.indexOf(pid) >= 0; })[0];
        v.writer = !!mine;
        v.left = g.writers.filter(function (id) { return !g.ans[id] && api.isActive(id); }).length;
        v.nWriters = g.writers.length;
        if (mine) {
          v.prompt = mine.p;
          v.mine = g.ans[pid] ? g.ans[pid].text : null;
          v.mineIdea = !!(g.ans[pid] && g.ans[pid].idea);
          if (!v.mine) {
            v.buzz = 'write';
            v.bad = !!g.bad[pid];
            if (g.ideas[pid]) { v.ideaText = g.ideas[pid].text; v.ideaK = g.ideas[pid].k; }
          }
        }
        return v;
      }
      var m = g.mu[g.cur];
      if (!m) return v;
      var au = shownAuthors(m);
      var myK = au.indexOf(pid);
      v.prompt = m.p;
      v.writer = myK >= 0;
      if (v.writer) { v.mine = g.ans[pid] ? g.ans[pid].text : null; v.myLabel = myK; }
      if (g.step === 'vote') {
        v.endAt = api.timerEnd('vote');
        if (!v.writer) {
          v.answers = shownAnswers(g, m);
          v.myVote = m.ballots[pid] != null ? m.ballots[pid] : null;
          if (v.myVote == null) v.buzz = 'vote' + g.cur;
        }
        v.left = voterIds(api, m).filter(function (id) { return m.ballots[id] == null && api.isActive(id); }).length;
      }
      if (g.step === 'reveal' && m.res) {
        v.kind = m.res.kind;
        if (v.writer) { v.gain = m.res.gain[myK]; v.won = m.res.winIdx === myK; v.sweep = m.res.sweep && v.won; v.half = !!m.res.idea[myK] && !!v.mine; }
        else if (m.ballots[pid] != null) { v.myVote = m.ballots[pid]; v.pickedWinner = m.res.winIdx === m.ballots[pid]; }
        v.last = g.cur >= g.mu.length - 1;
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-funny host-game">';
      var LBL = ['A', 'B'];
      var of = v.total > 1 && v.idx >= 0 ? '<div class="fn-of">' + PD.L('Prompt ' + (v.idx + 1) + ' of ' + v.total, '第' + (v.idx + 1) + '题，共' + v.total + '题') + '</div>' : '';
      if (v.step === 'write') {
        h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">✍️</span> ' + PD.L('Writers, write!', '用手机写答案') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          R.cue('🗳️', 'Others vote next', '其他人等一下投票', 'hg-line') +
          '<div class="hg-count">✍️ ' + PD.L('Answers in: ', '已写：') + '<b>' + v.done.length + '</b> / ' + v.writers.length + '</div>' +
          '<div class="av-row">' + v.writers.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm') +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '✍️') + '</span></div>';
          }).join('') + '</div>';
        return h + '</div>';
      }
      if (!v.prompt) return h + ('<div class="hg-big">' + PD.L('Funniest answer', '最搞笑答案') + '</div></div>');
      h += of + '<div class="hg-prompt card fn-hprompt">' + R.bi(v.prompt, 'l') + '</div>';
      var res = v.res;
      if (v.step === 'reveal' && res && res.kind === 'jinx') {
        h += '<div class="fn-banner pop">🙊 ' + PD.L('Jinx!', '撞答案！') + '</div>' +
          '<div class="fn-cards"><div class="fn-card win"><div class="fn-text">' + R.esc(v.answers[0]) + '</div>' +
          '<div class="fn-by">' + R.av(v.authors[0], 's') + R.esc(R.name(v.authors[0])) + PD.L(' &amp; ', '和') + R.av(v.authors[1], 's') + R.esc(R.name(v.authors[1])) + PD.L(' both wrote this!', '写了一样的！') + '</div></div></div>' +
          '<div class="hg-line" aria-label="' + PD.L('Same answer: no vote, no points.', '答案一样：不投票，没有分。') + '">' + PD.L('0 · same answer, no points', '0 · 答案一样，没有分') + '</div>';
      } else if (v.step === 'reveal' && res && res.kind === 'none') {
        h += ('<div class="fn-banner">🤷 ' + PD.L('Nobody answered', '没人回答') + '</div>');
      } else {
        h += '<div class="fn-cards">' + [0, 1].map(function (k) {
          var txt = v.answers[k];
          var rv = v.step === 'reveal' && res;
          var win = rv && res.winIdx === k;
          var body = '<div class="fn-card' + (win ? ' win pop' : '') + (txt ? '' : ' none') + '"><span class="fn-tag">' + LBL[k] + '</span>' +
            (win ? '<span class="fn-crown" aria-hidden="true">' + R.crown() + '</span>' : '') +
            '<div class="fn-text">' + (txt ? R.esc(txt) : (PD.L('(no answer)', '（没有答案）'))) + '</div>';
          if (rv) {
            body += '<div class="fn-foot"><span class="fn-by">' + R.av(v.authors[k], 's', { crown: win }) + R.esc(R.name(v.authors[k])) + '</span>' +
              '<span class="fn-n">' + PD.L(res.n[k] + ' vote' + (res.n[k] === 1 ? '' : 's'), res.n[k] + '票') + '</span></div>' +
              (res.gain[k] ? '<div class="fn-gain">+' + res.gain[k] + (res.idea[k] && txt ? PD.L(' (idea answer: half)', '（用了提示：减半）') : '') + '</div>' :
                (res.idea[k] && txt && res.n[k] ? ('<div class="fn-gain note">' + PD.L('idea answer: half', '用了提示：减半') + '</div>') : ''));
          }
          return body + '</div>';
        }).join('') + '</div>';
        if (v.step === 'vote') {
          h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">🗳️</span> ' + PD.L('Vote!', '用手机投票') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
            '<div class="hg-count">' + PD.L('Votes in: ', '已投：') + '<b>' + v.voted.length + '</b> / ' + v.expected.filter(function (id) { return v.active.indexOf(id) >= 0; }).length + '</div>' +
            '<div class="av-row">' + v.expected.map(function (id) {
              var done = v.voted.indexOf(id) >= 0;
              return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 's') +
                '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '…') + '</span></div>';
            }).join('') + ('</div><div class="hg-line muted">🤫 ' + PD.L('Secret authors', '揭晓前保密') + '</div>');
        } else if (v.step === 'drum') {
          h += '<div class="hg-drum">🥁 ' + PD.L('Drumroll…', '揭晓中…') + '</div>';
        } else if (v.step === 'reveal' && res) {
          var line = '';
          if (res.kind === 'default') line = ('☝️ ' + PD.L('Only one answer: all votes', '只有一个答案，全部票归它'));
          else if (res.sweep) line = '<b>' + PD.L('Sweep! +2', '全票通过 +2') + '</b>';
          else if (res.tie) line = ('🤝 ' + PD.L('Both keep votes', '平局！'));
          else if (res.winIdx < 0) line = ('🤷 ' + PD.L('No votes', '没有人投票'));
          h += '<div class="fn-banner pop">' + (res.winIdx >= 0 ? '🎉 ' + R.esc(R.name(v.authors[res.winIdx])) + (' ' + PD.L('wins!', '赢了！')) : (res.tie ? '🤝 ' + PD.L('Tie!', '平局！') : '')) + '</div>' +
            (line ? '<div class="hg-line">' + line + '</div>' : '');
        }
      }
      if (v.step === 'reveal') h += '<div class="hg-line muted"><span aria-label="' + (v.last ? PD.L('Results next', '马上看结果') : PD.L('Next prompt in', '马上下一题')) + '">⏭ ⏱️</span> ' + R.timer(v.endAt) + '</div>';
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-funny phone-game">';
      var LBL = ['A', 'B'];
      var small = v.prompt ? '<div class="card ph-prompt fn-pprompt">' + R.bi(v.prompt, 'm') + '</div>' : '';
      if (v.step === 'write') {
        if (v.writer && !v.mine) {
          var key = 'fnw' + (v.ideaK || 0);
          h += R.cue('✍️', 'Write something funny', '写搞笑答案', 'ph-task') + small +
            '<form data-form="g:write" class="fn-form"><textarea name="v" data-keep="' + key + '" maxlength="' + MAX + '" rows="3" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="' + PD.L('Type in English or Chinese', '中文或英文都可以') + '" aria-label="' + PD.L('Your funny answer', '你的搞笑答案') + '">' +
            (v.ideaText ? R.esc(v.ideaText) : '') + '</textarea>' +
            '<div class="count-small"><span data-count-for="' + key + '">' + (v.ideaText ? chars(v.ideaText).length : 0) + '</span> / ' + MAX + '</div>' +
            '<div class="form-msg" role="status">' + (v.bad ? PD.L('Try another word 🙂', '换个说法') : R.esc((R.ui && R.ui.msg) || '')) + '</div>' +
            ('<button type="submit" class="btn gold wide">🔒 ' + PD.L('Lock it in', '确定') + '</button></form>') +
            R.gbtn(('💡 ' + PD.L('Need an idea?', '没灵感？')), 'idea', '', 'ghost wide') +
            ('<div class="muted center fn-note" aria-label="' + PD.L('Idea answers earn half points unless you change them.', '用提示的答案不改只得一半分。') + '">💡 = ½ ' + PD.L('points', '分（不改的话）') + '</div>') +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else if (v.writer) {
          h += small + R.locked(PD.L('Locked in ✓', '已提交'), '“' + R.esc(v.mine) + '”' + (v.mineIdea ? ' · 💡 ½' : '')) +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>' +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.lookUp('✍️ ' + PD.L(v.nWriters + ' writers are writing · 🗳️ next', v.nWriters + '人在写 · 🗳️ 准备投票')) +
            '<div class="muted center">' + (v.left ? '✍️ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + ' · ⏱️ ' + R.timer(v.endAt) + '</div>';
        }
        return h + '</div>';
      }
      var of = v.total > 1 && v.idx >= 0 ? '<div class="muted center">' + PD.L('Prompt ' + (v.idx + 1) + ' of ' + v.total, '第' + (v.idx + 1) + '题，共' + v.total + '题') + '</div>' : '';
      if (v.step === 'vote') {
        h += of + small;
        if (v.writer) {
          h += R.locked(PD.L('Your answer is up!', '你的答案在大屏幕上'), v.mine ? '“' + R.esc(v.mine) + '” · 🚫🗳️' : '🤷') +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>';
        } else if (v.myVote == null) {
          h += R.cue('🤭', 'Tap the funnier one', '选更好笑的', 'ph-task') +
            [0, 1].map(function (k) {
              return '<button type="button" class="choice fn-ans" data-act="g:vote" data-v="' + k + '"><span class="fn-tag">' + LBL[k] + '</span><span class="fn-atext">' + R.esc(v.answers[k] || '') + '</span></button>';
            }).join('');
        } else {
          h += R.locked(PD.L('Vote locked ✓', '已投票'), '🗳️ ' + LBL[v.myVote]) +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'drum') {
        h += R.lookUp('🥁');
      } else if (v.step === 'reveal') {
        if (v.kind === 'jinx') h += R.lookUp(('🙊 ' + PD.L('Jinx!', '撞答案！')));
        else if (v.kind === 'none') h += R.lookUp(('🤷 ' + PD.L('Nobody answered', '没人回答')));
        else if (v.writer) {
          h += '<div class="ph-result ' + (v.gain ? 'good' : '') + '">' +
            (v.gain || !v.won ? R.ptsBig(v.gain) : '<div class="ph-big">🏆 ' + PD.L('You won!', '你赢了！') + '</div>') +
            '<div>' + (v.mine ? '✍️ “' + R.esc(v.mine) + '”' : '🤷') + '</div>' +
            (v.sweep ? '<div><b>' + PD.L('Sweep! +2', '全票通过 +2') + '</b></div>' : '') + (v.half && v.gain ? '<div>💡 ½</div>' : '') + '</div>';
        } else {
          h += R.lookUp(v.myVote != null ? '🗳️ ' + LBL[v.myVote] + (v.pickedWinner ? ' 🎉 · ' + PD.L('you picked the winner!', '选中了！') : '') : '👀');
        }
        if (v.leader) h += R.gbtn(v.last ? ('🏆 ' + PD.L('Results', '看结果')) : ('⏭ ' + PD.L('Next prompt', '下一题')), 'next', String(v.idx), 'gold wide');
      } else {
        h += R.lookUp('');
      }
      return h + '</div>';
    }
  };

  // =====================================================================================================
  // "Everyone writes" mode (Quiplash structure), the default. Classic head-to-head stays as "Quick" (Q above).
  //  Round 1: K = min(players, 8) writers, P = up to 4 prompts. Each prompt has exactly 2 writers; with 3-4
  //  players everyone answers 2 prompts (a ring: 3 players answer 2 of 3 prompts each). With 5-8 players the
  //  4 prompts cover every writer (some answer 2). With 9+, 8 writers rotate across the night (cap: 4 prompts,
  //  so the turn stays near 3 minutes). Writing {t:60}. Then each prompt is voted head to head by everyone not
  //  in that matchup: +1 per vote (Quiplash's x100 points, on our scale), sweep +1 (every vote, 3+ votes).
  //  "Give me a joke" fills one of the game's jokes; unchanged it is marked as the game's and earns half.
  //  A writer with no answer when time runs out (dropped or just didn't type) gets a game joke as stand-in:
  //  it is voted like any answer, but nobody scores its votes. Same answer twice = jinx, no vote, 0.
  //  Final "Last laugh 最后一笑": everyone answers one shared prompt ({t:45}), all answers shown without
  //  names, everyone has 3 votes for 3 different answers (never their own; fewer if fewer answers are open to
  //  them), taps to pick or unpick, then Lock in; picks not locked still count when time runs out.
  //  +2 per vote. Identical answers share one jinx card nobody can vote for.
  //  VIP: may hide one answer per turn during a vote (it scores 0; in round 1 the other answer then gets every
  //  voter's vote, no sweep; in the final, votes on it go back to their voters).
  // =====================================================================================================
  var A_WRITE = 60, A_VOTE = 20, A_REVEAL_MS = 9000, F_WRITE = 45, F_VOTE = 30, F_REVEAL_MS = 14000, MODE_MS = 12000;
  var MAXW = 8, MAXP = 4, FVOTES = 3;
  var FINAL_NAME = { en: 'Last laugh', zh: '最后一笑', py: 'zuìhòu yí xiào' };

  // Writer pairs as index pairs into the writer list (see the header): a ring, cut to cover everyone in 4 prompts.
  function buildEdges(K) {
    if (K <= 2) return [[0, 1]];
    var ring = [];
    for (var i = 0; i < K; i++) ring.push([i, (i + 1) % K]);
    if (K <= MAXP) return ring;
    var out = [];
    for (var e = 0; e < K && out.length < MAXP; e += 2) out.push(ring[e]);
    for (var o = 1; o < K && out.length < MAXP; o += 2) out.push(ring[o]);
    return out;
  }
  function used(g) { // every answer text in play this turn (to keep the game's jokes from repeating)
    var t = [];
    (g.mu || []).forEach(function (m) { m.a.forEach(function (x) { if (x) t.push(x.text); }); });
    Object.keys((g.fin && g.fin.a) || {}).forEach(function (k) { t.push(g.fin.a[k].text); });
    Object.keys(g.jk || {}).forEach(function (k) { if (g.jk[k]) t.push(g.jk[k].text); });
    return t;
  }
  function pickJoke(g, avoid, prev) {
    var u = used(g).concat(avoid || []);
    var IDEAS = ideas();
    var pool = IDEAS.filter(function (t) { return t !== prev && u.indexOf(t) < 0; });
    if (!pool.length) pool = IDEAS.filter(function (t) { return t !== prev && (avoid || []).indexOf(t) < 0; });
    if (!pool.length) pool = IDEAS.slice();
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function curPrompt(g, pid) {
    var q = g.q[pid] || [];
    for (var i = 0; i < q.length; i++) { var m = g.mu[q[i]]; if (!m.a[m.w.indexOf(pid)]) return q[i]; }
    return -1;
  }
  function liveIds(api, list) { var act = api.activeIds(); return list.filter(function (id) { return act.indexOf(id) >= 0; }); }

  function allStart(api) {
    var g = api.g, all = ids(api.players), L = api.leader.id;
    var live = liveIds(api, all);
    if (live.length < 2) live = all.slice();
    var W;
    if (live.length <= MAXW) W = live.slice();
    else {
      var others = live.filter(function (id) { return id !== L; });
      var picked = api.draw(others, 'funny:writers', MAXW - (live.indexOf(L) >= 0 ? 1 : 0)).slice(0, MAXW);
      W = (live.indexOf(L) >= 0 ? [L] : []).concat(picked);
    }
    W = shuffle(W);
    var edges = buildEdges(W.length);
    var list = (api.data && Array.isArray(api.data.funny) && api.data.funny.length) ? api.data.funny : FALLBACK;
    var prompts = api.draw(list, ID, edges.length + 1);
    while (prompts.length < edges.length + 1) prompts.push(FALLBACK[prompts.length % FALLBACK.length]);
    function P(p) { return { en: p.en, zh: p.zh || '', py: p.py || '' }; }
    g.writers = W;
    g.mu = shuffle(edges.map(function (e, i) {
      return { p: P(prompts[i]), w: [W[e[0]], W[e[1]]], order: Math.random() < 0.5 ? [0, 1] : [1, 0], a: [null, null], ballots: {}, res: null, hid: -1 };
    }));
    g.q = {};
    g.mu.forEach(function (m, mi) { m.w.forEach(function (id) { (g.q[id] = g.q[id] || []).push(mi); }); });
    g.fin = { p: P(prompts[edges.length]), a: {}, cards: null, ballots: {}, res: null };
    g.jk = {}; g.bad = {}; g.cur = -1; g.hidUsed = false; g.hideAsk = null;
    g.step = 'w1';
    api.setTimer('w1', api.secs(A_WRITE) * 1000);
    api.sfx('tap');
  }

  // ---------- round 1 ----------
  function w1AllIn(api) {
    var g = api.g, live = liveIds(api, g.writers);
    return live.length > 0 && live.every(function (id) { return curPrompt(g, id) < 0; });
  }
  function endW1(api) {
    var g = api.g;
    if (g.step !== 'w1') return;
    api.clearTimer('w1');
    g.mu.forEach(function (m) {
      if (!m.a[0] && !m.a[1]) { m.none = true; return; }
      [0, 1].forEach(function (s) {
        if (!m.a[s]) m.a[s] = { text: pickJoke(g, [m.a[1 - s].text]), joke: true, standin: true };
      });
    });
    g.jk = {}; g.hideAsk = null;
    g.cur = 0;
    api.sfx('end');
    openM(api);
  }
  function mShown(m) { return [m.order[0], m.order[1]]; } // slot index shown as A, B
  function mAuthors(m) { return mShown(m).map(function (s) { return m.w[s]; }); }
  function mAnswers(m) { return mShown(m).map(function (s) { return m.a[s]; }); }
  function mVoters(api, m) { return ids(api.players).filter(function (id) { return m.w.indexOf(id) < 0; }); }
  function openM(api) {
    var g = api.g, m = g.mu[g.cur];
    if (!m) return startFinal(api);
    m.ballots = {};
    if (m.none) return revealM(api, 'none');
    var a = mAnswers(m);
    if (!a[0].standin && !a[1].standin) {
      var k0 = jinxKey(a[0].text);
      if (k0 && k0 === jinxKey(a[1].text)) return revealM(api, 'jinx');
    }
    g.step = 'v1';
    api.setTimer('v1', api.secs(A_VOTE) * 1000);
    api.sfx('tap');
    if (!liveIds(api, mVoters(api, m)).length) endV1(api);
  }
  function v1AllIn(api) {
    var g = api.g, m = g.mu[g.cur];
    var live = liveIds(api, mVoters(api, m));
    return !live.length || live.every(function (id) { return m.ballots[id] != null; });
  }
  function endV1(api) {
    var g = api.g;
    if (g.step !== 'v1') return;
    api.clearTimer('v1');
    g.hideAsk = null;
    g.step = 'd1';
    api.setTimer('drum', DRUM_MS);
    api.sfx('drum');
  }
  function revealM(api, kind) {
    var g = api.g, m = g.mu[g.cur];
    api.clearTimer('v1'); api.clearTimer('drum');
    g.hideAsk = null;
    var au = mAuthors(m), an = mAnswers(m);
    var n = [0, 0], who = [[], []];
    if (kind === 'vote') {
      Object.keys(m.ballots).forEach(function (v) { var k = m.ballots[v]; if (k === 0 || k === 1) { n[k]++; who[k].push(v); } });
    } else if (kind === 'hidden') {
      var other = 1 - m.hid;
      who[other] = liveIds(api, mVoters(api, m));
      n[other] = who[other].length;
    }
    var total = n[0] + n[1], tie = n[0] === n[1], winIdx = tie ? -1 : (n[0] > n[1] ? 0 : 1);
    if (kind === 'jinx' || kind === 'none') winIdx = -1;
    var sweep = kind === 'vote' && winIdx >= 0 && total >= 3 && n[winIdx] === total;
    var gain = [0, 1].map(function (k) {
      if (kind === 'jinx' || kind === 'none' || !an[k] || an[k].standin || m.hid === k) return 0;
      var p = n[k] + (sweep && k === winIdx ? 1 : 0);
      return an[k].joke ? Math.floor(p / 2) : p;
    });
    m.res = {
      kind: kind, n: n, gain: gain, sweep: sweep, tie: kind === 'vote' && tie && total > 0, winIdx: winIdx, voters: who,
      joke: [0, 1].map(function (k) { return !!(an[k] && an[k].joke && !an[k].standin); }),
      standin: [0, 1].map(function (k) { return !!(an[k] && an[k].standin); }), hid: m.hid
    };
    au.forEach(function (id, k) { if (gain[k]) api.award(id, gain[k]); });
    g.step = 'r1';
    api.setTimer('next', A_REVEAL_MS);
    api.sfx(kind === 'jinx' || kind === 'none' ? 'skip' : 'reveal');
  }
  function nextM(api) {
    var g = api.g;
    if (g.step !== 'r1') return;
    api.clearTimer('next');
    g.cur++;
    if (g.cur >= g.mu.length) return startFinal(api);
    openM(api);
  }

  // ---------- final: Last laugh ----------
  function startFinal(api) {
    var g = api.g;
    g.cur = g.mu.length;
    g.jk = {}; g.bad = {}; g.hideAsk = null;
    g.step = 'fw';
    api.setTimer('fw', api.secs(F_WRITE) * 1000);
    api.sfx('tap');
  }
  function fwAllIn(api) {
    var g = api.g, live = liveIds(api, ids(api.players));
    return live.length > 0 && live.every(function (id) { return !!g.fin.a[id]; });
  }
  function fEligible(g, pid, k) {
    var c = g.fin.cards && g.fin.cards[k];
    return !!c && !c.jinx && !c.hidden && c.authors.indexOf(pid) < 0;
  }
  function fVoters(api) {
    var g = api.g;
    return ids(api.players).filter(function (id) {
      return g.fin.cards.some(function (c, k) { return fEligible(g, id, k); });
    });
  }
  function fCap(g, pid) {
    var n = 0;
    (g.fin.cards || []).forEach(function (c, k) { if (fEligible(g, pid, k)) n++; });
    return Math.min(FVOTES, n);
  }
  function fvAllIn(api) {
    var g = api.g, live = liveIds(api, fVoters(api));
    return !live.length || live.every(function (id) { return !!g.fin.locked[id]; });
  }
  function endFw(api) {
    var g = api.g;
    if (g.step !== 'fw') return;
    api.clearTimer('fw');
    var byKey = {}, cards = [];
    ids(api.players).forEach(function (id) {
      var a = g.fin.a[id];
      if (!a) return;
      var key = jinxKey(a.text) || ('#' + id);
      if (byKey[key]) { byKey[key].authors.push(id); byKey[key].jinx = true; byKey[key].joke = false; return; }
      byKey[key] = { text: a.text, authors: [id], jinx: false, joke: !!a.joke, hidden: false };
      cards.push(byKey[key]);
    });
    g.fin.cards = shuffle(cards);
    g.fin.ballots = {}; g.fin.locked = {};
    g.jk = {}; g.hideAsk = null;
    if (!fVoters(api).length) return revealF(api);
    g.step = 'fv';
    api.setTimer('fv', api.secs(F_VOTE) * 1000);
    api.sfx('tap');
    if (fvAllIn(api)) endFv(api);
  }
  function endFv(api) {
    var g = api.g;
    if (g.step !== 'fv') return;
    api.clearTimer('fv');
    g.hideAsk = null;
    g.step = 'fd';
    api.setTimer('drum', DRUM_MS);
    api.sfx('drum');
  }
  function revealF(api) {
    var g = api.g, cards = g.fin.cards || [];
    api.clearTimer('fv'); api.clearTimer('drum');
    g.hideAsk = null;
    var n = cards.map(function () { return 0; }), who = cards.map(function () { return []; });
    Object.keys(g.fin.ballots).forEach(function (v) {
      (g.fin.ballots[v] || []).forEach(function (k) { if (fEligible(g, v, k)) { n[k]++; who[k].push(v); } });
    });
    var gain = cards.map(function (c, k) {
      if (c.jinx || c.hidden) return 0;
      var p = n[k] * 2;
      return c.joke ? Math.floor(p / 2) : p;
    });
    var top = Math.max.apply(null, [0].concat(n));
    var win = top > 0 ? n.map(function (x, k) { return x === top ? k : -1; }).filter(function (k) { return k >= 0; }) : [];
    g.fin.res = { n: n, gain: gain, win: win, voters: who };
    cards.forEach(function (c, k) { if (gain[k]) c.authors.forEach(function (id) { api.award(id, gain[k]); }); });
    g.step = 'fr';
    api.setTimer('next', F_REVEAL_MS);
    api.sfx('reveal');
  }

  function q(s) { return '\u201c' + s + '\u201d'; }
  function allFinish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    ['mode', 'w1', 'v1', 'drum', 'next', 'fw', 'fv'].forEach(function (t) { api.clearTimer(t); });
    var lines = [];
    var none = { en: 'no points', zh: '没有分' };
    g.mu.forEach(function (m, i) {
      var r = m.res, au = mAuthors(m), an = mAnswers(m), tag = 'Prompt ' + (i + 1) + ': ', tz = '第' + (i + 1) + '题：';
      var a0 = api.name(au[0]), a1 = api.name(au[1]);
      if (!r) { lines.push({ text: { en: tag + a0 + ' vs ' + a1 + ': not played', zh: tz + a0 + '对' + a1 + '：没玩' }, pts: '' }); return; }
      if (r.kind === 'none') { lines.push({ text: { en: tag + 'no answers from ' + a0 + ' or ' + a1, zh: tz + a0 + '和' + a1 + '都没写答案' }, pts: '' }); return; }
      if (r.kind === 'jinx') { lines.push({ text: { en: tag + 'Jinx! ' + a0 + ' & ' + a1 + ' both wrote ' + q(an[0].text), zh: tz + '撞答案！' + a0 + '和' + a1 + '都写了' + q(an[0].text) }, pts: none }); return; }
      var order = r.winIdx === 1 ? [1, 0] : [0, 1];
      var parts = order.map(function (k) {
        var who = r.standin[k] ? 'the game (for ' + api.name(au[k]) + ')' : api.name(au[k]);
        return who + ' ' + (m.hid === k ? '(hidden by the VIP)' : q(an[k].text)) + ' (' + r.n[k] + ' vote' + (r.n[k] === 1 ? '' : 's') + (r.joke[k] ? ', game\u2019s joke: half' : '') + ')';
      });
      var partsZh = order.map(function (k) {
        var who = r.standin[k] ? '游戏（替' + api.name(au[k]) + '写）' : api.name(au[k]);
        return who + ' ' + (m.hid === k ? '（被房主隐藏）' : q(an[k].text)) + '（' + r.n[k] + '票' + (r.joke[k] ? '，游戏的笑话：减半' : '') + '）';
      });
      var pts = order.filter(function (k) { return r.gain[k]; }).map(function (k) { return '+' + r.gain[k] + ' ' + api.name(au[k]); }).join(', ');
      lines.push({ text: { en: tag + parts.join(' vs ') + (r.sweep ? ' \u00b7 sweep +1' : '') + (r.tie ? ' \u00b7 tie' : ''), zh: tz + partsZh.join(' 对 ') + (r.sweep ? ' \u00b7 全票通过 +1' : '') + (r.tie ? ' \u00b7 平局' : '') }, pts: pts });
    });
    var f = g.fin;
    if (f.res && f.cards && f.cards.length) {
      var order = f.cards.map(function (c, k) { return k; }).sort(function (a, b) { return f.res.n[b] - f.res.n[a]; });
      order.forEach(function (k) {
        var c = f.cards[k], nm = c.authors.map(api.name).join(' & ');
        if (c.jinx) { lines.push({ text: { en: 'Last laugh: Jinx! ' + nm + ' both wrote ' + q(c.text), zh: '最后一笑：撞答案！' + nm + '都写了' + q(c.text) }, pts: none }); return; }
        if (c.hidden) { lines.push({ text: { en: 'Last laugh: ' + nm + '\u2019s answer was hidden by the VIP', zh: '最后一笑：' + nm + '的答案被房主隐藏了' }, pts: '' }); return; }
        lines.push({ text: { en: 'Last laugh: ' + nm + ' ' + q(c.text) + ' ' + f.res.n[k] + ' vote' + (f.res.n[k] === 1 ? '' : 's') + (c.joke ? ' (game\u2019s joke: half)' : ''),
          zh: '最后一笑：' + nm + ' ' + q(c.text) + ' ' + f.res.n[k] + '票' + (c.joke ? '（游戏的笑话：减半）' : '') },
          pts: f.res.gain[k] ? '+' + f.res.gain[k] + ' ' + nm : '' });
      });
    } else lines.push({ text: { en: 'Last laugh: no answers this time', zh: '最后一笑：这次没有答案' }, pts: '' });
    var pts = api.points(), best = null, top = 0;
    Object.keys(pts).forEach(function (id) { if (pts[id] > top) { top = pts[id]; best = id; } else if (pts[id] === top) best = null; });
    api.finish({ title: best ? { en: api.name(best) + ' is the funniest!', zh: api.name(best) + '最搞笑！' } : { en: 'Funniest answer', zh: '最搞笑答案' }, lines: lines });
  }

  // ---------- VIP: hide one answer per turn during a vote ----------
  function canHide(api, pid) {
    var g = api.g;
    if (!api.isVip(pid) || g.hidUsed) return false;
    if (g.step === 'v1') return mVoters(api, g.mu[g.cur]).indexOf(pid) >= 0;
    return g.step === 'fv';
  }
  function hideTargets(api, pid) {
    var g = api.g;
    if (g.step === 'v1') return [0, 1];
    return (g.fin.cards || []).map(function (c, k) { return k; }).filter(function (k) {
      var c = g.fin.cards[k]; return !c.jinx && !c.hidden && c.authors.indexOf(pid) < 0;
    });
  }
  function doHide(api, k) {
    var g = api.g;
    g.hidUsed = true; g.hideAsk = null;
    api.sfx('skip');
    if (g.step === 'v1') { g.mu[g.cur].hid = k; return revealM(api, 'hidden'); }
    g.fin.cards[k].hidden = true;
    Object.keys(g.fin.ballots).forEach(function (v) {
      var b = g.fin.ballots[v], nb = b.filter(function (x) { return x !== k; });
      if (nb.length !== b.length) g.fin.locked[v] = false; // their vote came back: they can pick again
      g.fin.ballots[v] = nb;
    });
    if (!fVoters(api).length) return revealF(api);
    if (fvAllIn(api)) endFv(api);
  }

  var A = {
    onPlayers: function (api) {
      var g = api.g;
      if (g.step === 'w1' && (w1AllIn(api) || !liveIds(api, g.writers).length)) return endW1(api);
      if (g.step === 'v1' && v1AllIn(api)) return endV1(api);
      if (g.step === 'fw' && (fwAllIn(api) || !liveIds(api, ids(api.players)).length)) return endFw(api);
      if (g.step === 'fv' && fvAllIn(api)) return endFv(api);
    },
    act: function (api, pid, a, v) {
      var g = api.g, mi, m, text;
      if ((a === 'joke' || a === 'write') && (g.step === 'w1' || g.step === 'fw')) {
        var fin = g.step === 'fw';
        mi = fin ? (g.fin.a[pid] ? -1 : 'f') : curPrompt(g, pid);
        if (mi === -1) return;
        if (a === 'joke') {
          var avoid = [];
          if (!fin) { m = g.mu[mi]; var o = m.w[m.w[0] === pid ? 1 : 0]; if (m.a[m.w.indexOf(o)]) avoid.push(m.a[m.w.indexOf(o)].text); if (g.jk[o]) avoid.push(g.jk[o].text); }
          var prev = g.jk[pid] && g.jk[pid].mi === mi ? g.jk[pid] : null;
          g.jk[pid] = { mi: mi, text: pickJoke(g, avoid, prev && prev.text), k: (prev ? prev.k : 0) + 1 };
          g.bad[pid] = false;
          return;
        }
        text = tidy(v);
        if (!text) return;
        if (PDR.cleanText && !PDR.cleanText(text)) { g.bad[pid] = true; return; }
        var joke = !!(g.jk[pid] && g.jk[pid].mi === mi && text === tidy(g.jk[pid].text));
        if (fin) g.fin.a[pid] = { text: text, joke: joke };
        else { m = g.mu[mi]; m.a[m.w.indexOf(pid)] = { text: text, joke: joke }; }
        g.jk[pid] = null; g.bad[pid] = false;
        api.sfx('good');
        if (fin ? fwAllIn(api) : w1AllIn(api)) return fin ? endFw(api) : endW1(api);
        return;
      }
      if (a === 'vote' && g.step === 'v1') {
        m = g.mu[g.cur];
        if (!m || m.w.indexOf(pid) >= 0 || m.ballots[pid] != null) return;
        if (String(v) !== '0' && String(v) !== '1') return;
        if (m.hid === +v) return;
        m.ballots[pid] = +v;
        api.sfx('tap');
        if (v1AllIn(api)) endV1(api);
        return;
      }
      if ((a === 'fvote' || a === 'flock') && g.step === 'fv') {
        if (g.fin.locked[pid] || fVoters(api).indexOf(pid) < 0) return;
        var b = g.fin.ballots[pid] || [];
        if (a === 'flock') {
          if (!b.length) return;
          g.fin.locked[pid] = true;
          api.sfx('tap');
          if (fvAllIn(api)) endFv(api);
          return;
        }
        var k = parseInt(v, 10);
        if (String(k) !== String(v).trim() || !fEligible(g, pid, k)) return;
        var at = b.indexOf(k);
        if (at >= 0) b.splice(at, 1);
        else if (b.length < fCap(g, pid)) b.push(k);
        else return;
        g.fin.ballots[pid] = b;
        api.sfx('tap');
        return;
      }
      if (a === 'hideask' || a === 'hide' || a === 'hidecancel') {
        if (!canHide(api, pid)) return;
        if (a === 'hidecancel') { g.hideAsk = null; return; }
        var t = parseInt(v, 10);
        if (String(t) !== String(v).trim() || hideTargets(api, pid).indexOf(t) < 0) return;
        if (a === 'hideask') { g.hideAsk = { k: t, s: g.step + g.cur }; return; }
        if (!g.hideAsk || g.hideAsk.k !== t || g.hideAsk.s !== g.step + g.cur) return;
        return doHide(api, t);
      }
      if (a === 'next' && pid === api.leader.id) {
        if (g.step === 'r1' && String(v) === String(g.cur)) return nextM(api);
        if (g.step === 'fr' && String(v) === 'f') return allFinish(api);
      }
    },
    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'w1') return endW1(api);
      if (name === 'v1') return endV1(api);
      if (name === 'drum' && g.step === 'd1') return revealM(api, 'vote');
      if (name === 'drum' && g.step === 'fd') return revealF(api);
      if (name === 'next' && g.step === 'r1') return nextM(api);
      if (name === 'next' && g.step === 'fr') return allFinish(api);
      if (name === 'fw') return endFw(api);
      if (name === 'fv') return endFv(api);
    },

    // Public. Round 1: answers of the current prompt from its vote; authors and who voted what only at its reveal.
    hostView: function (api) {
      var g = api.g, act = api.activeIds();
      var v = { mode: 'all', step: g.step, total: g.mu.length, idx: g.cur, active: act };
      if (g.step === 'w1') {
        v.endAt = api.timerEnd('w1');
        v.writers = g.writers.slice();
        v.need = g.writers.map(function (id) { return (g.q[id] || []).length; });
        v.got = g.writers.map(function (id) { return (g.q[id] || []).filter(function (mi) { var m = g.mu[mi]; return !!m.a[m.w.indexOf(id)]; }).length; });
        return v;
      }
      if (g.step === 'v1' || g.step === 'd1' || g.step === 'r1') {
        var m = g.mu[g.cur];
        v.prompt = m.p;
        v.answers = mAnswers(m).map(function (x, k) { return m.hid === k ? null : (x ? x.text : null); });
        v.hid = m.hid;
        if (g.step === 'v1') {
          v.endAt = api.timerEnd('v1');
          v.expected = mVoters(api, m);
          v.voted = Object.keys(m.ballots).length;
          v.need = liveIds(api, v.expected).length;
        }
        if (g.step === 'r1' && m.res) {
          v.authors = mAuthors(m); v.res = m.res; v.endAt = api.timerEnd('next'); v.last = g.cur >= g.mu.length - 1;
        }
        return v;
      }
      var f = g.fin;
      v.prompt = f.p;
      if (g.step === 'fw') {
        v.endAt = api.timerEnd('fw');
        v.writers = ids(api.players);
        v.done = v.writers.filter(function (id) { return !!f.a[id]; });
        return v;
      }
      v.cards = (f.cards || []).map(function (c) { return { text: c.hidden ? null : c.text, jinx: c.jinx, hidden: c.hidden }; });
      if (g.step === 'fv') {
        v.endAt = api.timerEnd('fv');
        var fv = fVoters(api);
        v.need = liveIds(api, fv).length;
        v.voted = fv.filter(function (id) { return !!f.locked[id]; }).length;
      }
      if (g.step === 'fr' && f.res) {
        v.authors = f.cards.map(function (c) { return c.authors.slice(); });
        v.joke = f.cards.map(function (c) { return c.joke; });
        v.res = f.res; v.endAt = api.timerEnd('next');
      }
      return v;
    },

    // Private to one phone: its own prompts and answers while writing; the public answers while voting; its own ballot.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { mode: 'all', step: g.step, leader: isL, leaderName: api.leader.name, total: g.mu.length, idx: g.cur };
      var vipBits = function () {
        if (!canHide(api, pid)) return;
        v.canHide = hideTargets(api, pid);
        if (g.hideAsk && g.hideAsk.s === g.step + g.cur) v.hideAsk = g.hideAsk.k;
      };
      if (g.step === 'w1') {
        v.endAt = api.timerEnd('w1');
        var myQ = g.q[pid] || [];
        v.writer = myQ.length > 0;
        v.nWriters = g.writers.length;
        v.left = liveIds(api, g.writers).filter(function (id) { return curPrompt(g, id) >= 0; }).length;
        if (v.writer) {
          var mi = curPrompt(g, pid);
          v.nMine = myQ.length;
          v.mine = myQ.map(function (x) { var m = g.mu[x]; var a = m.a[m.w.indexOf(pid)]; return a ? { text: a.text, joke: !!a.joke } : null; }).filter(Boolean);
          if (mi >= 0) {
            v.prompt = g.mu[mi].p; v.mi = mi; v.pos = myQ.indexOf(mi) + 1; v.buzz = 'w1' + mi; v.bad = !!g.bad[pid];
            if (g.jk[pid] && g.jk[pid].mi === mi) { v.jokeText = g.jk[pid].text; v.jokeK = g.jk[pid].k; }
          }
        }
        return v;
      }
      if (g.step === 'v1' || g.step === 'd1' || g.step === 'r1') {
        var m = g.mu[g.cur], au = mAuthors(m), myK = au.indexOf(pid);
        v.prompt = m.p;
        v.writer = myK >= 0;
        if (v.writer) { var mine = m.a[m.w.indexOf(pid)]; v.mineText = mine && !mine.standin ? mine.text : null; }
        if (g.step === 'v1') {
          v.endAt = api.timerEnd('v1');
          if (!v.writer) {
            v.answers = mAnswers(m).map(function (x, k) { return m.hid === k ? null : x.text; });
            v.myVote = m.ballots[pid] != null ? m.ballots[pid] : null;
            if (v.myVote == null) v.buzz = 'v1' + g.cur;
            vipBits();
          }
          v.left = liveIds(api, mVoters(api, m)).filter(function (id) { return m.ballots[id] == null; }).length;
        }
        if (g.step === 'r1' && m.res) {
          v.kind = m.res.kind; v.last = g.cur >= g.mu.length - 1;
          if (v.writer) { v.gain = m.res.gain[myK]; v.won = m.res.winIdx === myK; v.sweep = m.res.sweep && v.won; v.half = m.res.joke[myK]; v.standin = m.res.standin[myK]; }
          else if (m.ballots[pid] != null) { v.myVote = m.ballots[pid]; v.pickedWinner = m.res.winIdx === m.ballots[pid]; }
        }
        return v;
      }
      var f = g.fin;
      v.prompt = f.p;
      if (g.step === 'fw') {
        v.endAt = api.timerEnd('fw');
        v.mineText = f.a[pid] ? f.a[pid].text : null;
        v.mineJoke = !!(f.a[pid] && f.a[pid].joke);
        v.left = liveIds(api, ids(api.players)).filter(function (id) { return !f.a[id]; }).length;
        if (!v.mineText) {
          v.buzz = 'fw'; v.bad = !!g.bad[pid];
          if (g.jk[pid] && g.jk[pid].mi === 'f') { v.jokeText = g.jk[pid].text; v.jokeK = g.jk[pid].k; }
        }
        return v;
      }
      var cards = f.cards || [];
      v.cards = cards.map(function (c, k) { return { text: c.hidden ? null : c.text, jinx: c.jinx, hidden: c.hidden, mine: c.authors.indexOf(pid) >= 0, ok: fEligible(g, pid, k) }; });
      if (g.step === 'fv') {
        v.endAt = api.timerEnd('fv');
        v.voter = fVoters(api).indexOf(pid) >= 0;
        v.myVotes = (f.ballots[pid] || []).slice();
        v.locked = !!f.locked[pid];
        v.cap = fCap(g, pid);
        if (v.voter && !v.locked) v.buzz = 'fv';
        v.left = liveIds(api, fVoters(api)).filter(function (id) { return !f.locked[id]; }).length;
        vipBits();
      }
      if (g.step === 'fr' && f.res) {
        var myC = -1;
        cards.forEach(function (c, k) { if (c.authors.indexOf(pid) >= 0) myC = k; });
        v.myCard = myC;
        v.gain = myC >= 0 ? f.res.gain[myC] : 0;
        v.won = f.res.win.indexOf(myC) >= 0;
        v.myVotes = (f.ballots[pid] || []).slice();
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-funny host-game">', LBL = ['A', 'B'];
      function ticks(list, isDone, label) {
        return '<div class="av-row">' + list.map(function (id, i) {
          var done = isDone(id, i);
          return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 's') +
            '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : label(id, i)) + '</span></div>';
        }).join('') + '</div>';
      }
      if (v.step === 'w1') {
        var gotAll = 0, needAll = 0;
        v.need.forEach(function (n, i) { needAll += n; gotAll += v.got[i]; });
        h += ('<div class="fn-round">' + PD.L('Round 1', '第一轮') + '</div>') +
          ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">✍️</span> ' + PD.L('Write!', '用手机写答案') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          R.cue('🤫', 'Secret prompts', '谁写哪题保密', 'hg-line') +
          '<div class="hg-count">✍️ ' + PD.L('Answers in: ', '已写：') + '<b>' + gotAll + '</b> / ' + needAll + '</div>' +
          ticks(v.writers, function (id, i) { return v.got[i] >= v.need[i]; }, function (id, i) { return v.got[i] + '/' + v.need[i]; });
        return h + '</div>';
      }
      if (v.step === 'v1' || v.step === 'd1' || v.step === 'r1') {
        var res = v.step === 'r1' ? v.res : null;
        h += '<div class="fn-of">' + PD.L('Round 1 · Prompt ' + (v.idx + 1) + ' of ' + v.total, '第一轮 · 第' + (v.idx + 1) + '题，共' + v.total + '题') + '</div>' +
          '<div class="hg-prompt card fn-hprompt">' + R.bi(v.prompt, 'l') + '</div>';
        if (res && res.kind === 'none') return h + ('<div class="fn-banner">🤷 ' + PD.L('Nobody answered', '没人回答') + '</div></div>');
        if (res && res.kind === 'jinx') {
          return h + '<div class="fn-banner pop">🙊 ' + PD.L('Jinx!', '撞答案！') + '</div><div class="fn-cards"><div class="fn-card win"><div class="fn-text">' + R.esc(v.answers[0]) + '</div>' +
            '<div class="fn-by">' + R.av(v.authors[0], 's') + R.esc(R.name(v.authors[0])) + PD.L(' &amp; ', '和') + R.av(v.authors[1], 's') + R.esc(R.name(v.authors[1])) + PD.L(' both wrote this!', '写了一样的！') + '</div></div></div>' +
            '<div class="hg-line" aria-label="' + PD.L('Same answer: no vote, no points.', '答案一样：不投票，没有分。') + '">' + PD.L('0 · same answer, no points', '0 · 答案一样，没有分') + '</div>' + nextLine() + '</div>';
        }
        h += '<div class="fn-cards">' + [0, 1].map(function (k) {
          var txt = v.answers[k], win = res && res.winIdx === k;
          var b = '<div class="fn-card' + (win ? ' win pop' : '') + (txt == null ? ' none' : '') + '"><span class="fn-tag">' + LBL[k] + '</span>' +
            (win ? '<span class="fn-crown" aria-hidden="true">' + R.crown() + '</span>' : '') +
            '<div class="fn-text">' + (txt == null ? ('🙈 ' + PD.L('Hidden by the VIP', '已被隐藏')) : R.esc(txt)) + '</div>';
          if (res) {
            var by = res.standin[k] ? '🛟 ' + PD.L('The game\u2019s joke (for ' + R.esc(R.name(v.authors[k])) + ')', '游戏代写（替' + R.esc(R.name(v.authors[k])) + '）') : R.esc(R.name(v.authors[k]));
            b += '<div class="fn-foot"><span class="fn-by">' + R.av(v.authors[k], 's', { crown: win }) + by + '</span>' +
              '<span class="fn-n">' + PD.L(res.n[k] + ' vote' + (res.n[k] === 1 ? '' : 's'), res.n[k] + '票') + '</span></div>' +
              (res.voters[k].length && res.kind === 'vote' ? '<div class="fn-voters">' + res.voters[k].map(function (id) { return R.av(id, 28); }).join('') + '</div>' : '') +
              (res.gain[k] ? '<div class="fn-gain">+' + res.gain[k] + (res.joke[k] ? (' ' + PD.L('(🛟 game\u2019s joke: half)', '（🛟 游戏的笑话：减半）')) : '') + '</div>' :
                (res.joke[k] && res.n[k] ? ('<div class="fn-gain note">🛟 ' + PD.L('game\u2019s joke: half', '游戏的笑话：减半') + '</div>') : ''));
          }
          return b + '</div>';
        }).join('') + '</div>';
        if (v.step === 'v1') {
          h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">🗳️</span> ' + PD.L('Vote!', '用手机投票') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
            '<div class="hg-count">' + PD.L('Votes in: ', '已投：') + '<b>' + v.voted + '</b> / ' + v.need + '</div>' +
            ('<div class="hg-line muted">🤫 ' + PD.L('Secret until the reveal', '揭晓前保密') + '</div>');
        } else if (v.step === 'd1') {
          h += '<div class="hg-drum">🥁 ' + PD.L('Drumroll…', '揭晓中…') + '</div>';
        } else if (res) {
          var line = '';
          if (res.kind === 'hidden') line = ('🙈 ' + PD.L('One hidden: all votes to the other', '另一个拿到所有票'));
          else if (res.sweep) line = '<b>' + PD.L('Sweep! +1', '全票通过 +1') + '</b>';
          else if (res.tie) line = ('🤝 ' + PD.L('Both keep votes', '平局！'));
          else if (res.winIdx < 0) line = ('🤷 ' + PD.L('No votes', '没有人投票'));
          h += '<div class="fn-banner pop">' + (res.winIdx >= 0 ? '🎉 ' + (res.standin[res.winIdx] ? PD.L('The game\u2019s joke wins!', '游戏赢了！') : R.esc(R.name(v.authors[res.winIdx])) + (' ' + PD.L('wins!', '赢了！'))) : (res.tie ? '🤝 ' + PD.L('Tie!', '平局！') : '')) + '</div>' +
            (line ? '<div class="hg-line">' + line + '</div>' : '') + nextLine();
        }
        return h + '</div>';
      }
      // final
      h += '<div class="fn-final-t">🏮 ' + PDR.zhSpan(R.esc(PD.t(FINAL_NAME))) + '</div>' +
        '<div class="hg-prompt card fn-hprompt">' + R.bi(v.prompt, v.step === 'fw' ? 'l' : 'm') + '</div>';
      if (v.step === 'fw') {
        h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">✍️</span> ' + PD.L('Everyone writes!', '每人写一个答案') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          R.cue('🗳️', '3 votes · ×2 points', '投3票，每票双倍', 'hg-line') +
          '<div class="hg-count">✍️ ' + PD.L('Answers in: ', '已写：') + '<b>' + v.done.length + '</b> / ' + v.writers.filter(function (id) { return v.active.indexOf(id) >= 0; }).length + '</div>' +
          ticks(v.writers, function (id) { return v.done.indexOf(id) >= 0; }, function () { return '✍️'; });
        return h + '</div>';
      }
      if (!v.cards.length) return h + ('<div class="fn-banner">🤷 ' + PD.L('No answers', '没有答案') + '</div>') + nextLine() + '</div>';
      var fr = v.step === 'fr' ? v.res : null;
      h += '<div class="fn-fgrid' + (v.cards.length > 8 ? ' many' : '') + '">' + v.cards.map(function (c, k) {
        var win = fr && fr.win.indexOf(k) >= 0;
        var b = '<div class="fn-fcard' + (win ? ' win pop' : '') + (c.hidden || c.jinx ? ' none' : '') + '"><span class="fn-ftag">' + (k + 1) + '</span>' +
          (win ? '<span class="fn-crown" aria-hidden="true">' + R.crown() + '</span>' : '') +
          '<div class="fn-ftext">' + (c.hidden ? ('🙈 ' + PD.L('Hidden by the VIP', '已被隐藏')) : R.esc(c.text)) + (c.jinx ? ' <b class="fn-jx">🙊 ' + PD.L('Jinx!', '撞答案') + '</b>' : '') + '</div>';
        if (fr) {
          b += '<div class="fn-ffoot"><span class="fn-fby">' + v.authors[k].map(function (id) { return R.av(id, 26) + R.esc(R.name(id)); }).join(' &amp; ') + '</span>' +
            '<span class="fn-fn" aria-label="' + PD.L(fr.n[k] + ' votes', fr.n[k] + '票') + '">' + fr.n[k] + (fr.gain[k] ? ' · +' + fr.gain[k] : '') + '</span></div>' +
            (v.joke[k] ? ('<div class="fn-gain note">🛟 ' + PD.L('game\u2019s joke: half', '游戏的笑话：减半') + '</div>') : '');
        }
        return b + '</div>';
      }).join('') + '</div>';
      if (v.step === 'fv') {
        h += ('<div class="hg-row"><div class="hg-big"><span aria-hidden="true">🗳️</span> ' + PD.L('Pick 3 favorites!', '每人投3个') + '</div>') + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="hg-count">🗳️ ' + PD.L('Done voting: ', '已投完：') + '<b>' + v.voted + '</b> / ' + v.need + ' · <span class="muted" aria-label="' + PD.L('No voting for your own', '不能投自己') + '">🚫 ' + PD.L('not your own', '不能投自己') + '</span></div>';
      } else if (v.step === 'fd') h += '<div class="hg-drum">🥁 ' + PD.L('Drumroll…', '揭晓中…') + '</div>';
      else if (fr) {
        var winners = fr.win.length ? fr.win.map(function (k) { return v.authors[k].map(function (id) { return R.esc(R.name(id)); }).join(PD.L(' &amp; ', '和')); }).join(PD.L(', ', '、')) : '';
        h += '<div class="fn-banner pop">' + (fr.win.length ? '🎉 ' + PD.L(winners + ' get' + (fr.win.length === 1 && v.authors[fr.win[0]].length === 1 ? 's' : '') + ' the last laugh!', winners + '笑到最后！') : ('🤷 ' + PD.L('No votes', '没有人投票'))) + '</div>' +
          '<div class="hg-line muted">🗳️ ' + PD.L('+2 per vote', '每票 +2') + '</div>' + nextLine();
      }
      return h + '</div>';
      function nextLine() {
        return '<div class="hg-line muted"><span aria-label="' + (v.step === 'fr' ? PD.L('Results in', '马上看结果') : (v.last ? PD.L('Last laugh next in', '马上进入最后一笑') : PD.L('Next prompt in', '马上下一题'))) + '">⏭ ⏱️</span> ' + R.timer(v.endAt) + '</div>';
      }
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-funny phone-game">', LBL = ['A', 'B'];
      var small = v.prompt ? '<div class="card ph-prompt fn-pprompt">' + R.bi(v.prompt, 'm') + '</div>' : '';
      function form(key) {
        return '<form data-form="g:write" class="fn-form"><textarea name="v" data-keep="' + key + '" maxlength="' + MAX + '" rows="3" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="' + PD.L('Type in English or Chinese', '中文或英文都可以') + '" aria-label="' + PD.L('Your funny answer', '你的搞笑答案') + '">' +
          (v.jokeText ? R.esc(v.jokeText) : '') + '</textarea>' +
          '<div class="count-small"><span data-count-for="' + key + '">' + (v.jokeText ? chars(v.jokeText).length : 0) + '</span> / ' + MAX + '</div>' +
          '<div class="form-msg" role="status">' + (v.bad ? PD.L('Try another word 🙂', '换个说法') : R.esc((R.ui && R.ui.msg) || '')) + '</div>' +
          ('<button type="submit" class="btn gold wide">🔒 ' + PD.L('Lock it in', '确定') + '</button></form>') +
          R.gbtn(('🛟 ' + PD.L('Give me a joke', '给我一个笑话')), 'joke', '', 'ghost wide') +
          ('<div class="muted center fn-note" aria-label="' + PD.L('The game\u2019s joke is marked as the game\u2019s and earns half, unless you change it.', '游戏给的笑话会标出来，不改只得一半分。') + '">🛟 = ½ ' + PD.L('points', '分（不改的话）') + '</div>');
      }
      function hideBox() {
        if (!v.canHide || !v.canHide.length) return '';
        var nm = function (k) { return v.step === 'v1' ? LBL[k] : String(k + 1); };
        if (v.hideAsk != null) {
          return '<div class="fn-vip card"><b>' + PD.L('VIP: hide answer ' + nm(v.hideAsk) + ' for everyone?', '房主：对所有人隐藏答案' + nm(v.hideAsk) + '？') + '</b><br><small>' + PD.L('0 points · 1 per turn', '0分 · 每轮只能隐藏一个') + '</small>' +
            '<div class="row">' + R.gbtn(('🙈 ' + PD.L('Yes, hide it', '隐藏')), 'hide', String(v.hideAsk), 'primary') + R.gbtn(PD.L('No', '不了'), 'hidecancel', '', 'ghost') + '</div></div>';
        }
        return ('<div class="fn-vip"><div class="muted">⭐ ' + PD.L('VIP: hide unkind', '隐藏不合适的') + '</div><div class="row fn-vrow">') +
          v.canHide.map(function (k) { return R.gbtn('🙈 ' + PD.L('Hide ', '隐藏') + nm(k), 'hideask', String(k), 'ghost small'); }).join('') + '</div></div>';
      }
      if (v.step === 'w1') {
        if (v.writer && v.prompt) {
          h += R.cue('✍️', 'Write something funny', '写搞笑答案', 'ph-task') + '<div class="muted center">' + PD.L('Prompt ' + v.pos + ' of ' + v.nMine, '第' + v.pos + '题，共' + v.nMine + '题') + '</div>' +
            small + form('fa' + v.mi + '_' + (v.jokeK || 0)) + '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else if (v.writer) {
          h += R.locked(PD.L('All locked in ✓', '都写好了'), v.mine.map(function (a) { return '“' + R.esc(a.text) + '”' + (a.joke ? ' 🛟' : ''); }).join('<br>')) +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div><div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.lookUp(('🗳️ ' + PD.L('You vote on every prompt', '这轮你投票，决赛你也写'))) +
            '<div class="muted center">' + R.timer(v.endAt) + '</div>';
        }
        return h + '</div>';
      }
      if (v.step === 'v1' || v.step === 'd1' || v.step === 'r1') {
        h += '<div class="muted center">' + PD.L('Round 1 · Prompt ' + (v.idx + 1) + ' of ' + v.total, '第一轮 · 第' + (v.idx + 1) + '题，共' + v.total + '题') + '</div>' + small;
        if (v.step === 'v1') {
          if (v.writer) {
            h += R.locked(PD.L('Your answer is up!', '你的答案在大屏幕上'), (v.mineText ? '“' + R.esc(v.mineText) + '” · ' : '🛟 · ') + '🚫🗳️ · ' + PD.L('you can\'t vote on this one', '这题你不能投')) +
              '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>';
          } else if (v.myVote == null) {
            h += R.cue('🤭', 'Tap the funnier one', '选更好笑的', 'ph-task') +
              [0, 1].map(function (k) {
                if (v.answers[k] == null) return '<div class="choice fn-ans none"><span class="fn-tag">' + LBL[k] + ('</span><span class="fn-atext">🙈 ' + PD.L('Hidden', '已隐藏') + '</span></div>');
                return '<button type="button" class="choice fn-ans" data-act="g:vote" data-v="' + k + '"><span class="fn-tag">' + LBL[k] + '</span><span class="fn-atext">' + R.esc(v.answers[k]) + '</span></button>';
              }).join('') + hideBox();
          } else {
            h += R.locked(PD.L('Vote locked ✓', '已投票'), '🗳️ ' + LBL[v.myVote]) +
              '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>' + hideBox();
          }
          h += '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else if (v.step === 'd1') h += R.lookUp('🥁');
        else {
          if (v.kind === 'jinx') h += R.lookUp(('🙊 ' + PD.L('Jinx!', '撞答案！')));
          else if (v.kind === 'none') h += R.lookUp(('🤷 ' + PD.L('Nobody answered', '没人回答')));
          else if (v.writer) {
            h += '<div class="ph-result ' + (v.gain ? 'good' : '') + '">' + (v.gain || !v.won ? R.ptsBig(v.gain) : '<div class="ph-big">🏆 ' + PD.L('You won!', '你赢了！') + '</div>') +
              '<div>' + (v.standin ? '🛟 · ' + PD.L('the game wrote yours', '游戏帮你写的') : '✍️ “' + R.esc(v.mineText || '') + '”') + '</div>' +
              (v.sweep ? '<div><b>' + PD.L('Sweep! +1', '全票通过 +1') + '</b></div>' : '') + (v.half && v.gain ? '<div>🛟 ½</div>' : '') + '</div>';
          } else h += R.lookUp(v.myVote != null ? '🗳️ ' + LBL[v.myVote] + (v.pickedWinner ? ' 🎉 · ' + PD.L('you picked the winner!', '选中了！') : '') : '👀');
          if (v.leader) h += R.gbtn(v.last ? ('🏮 ' + PD.L('Last laugh', '最后一笑')) : ('⏭ ' + PD.L('Next prompt', '下一题')), 'next', String(v.idx), 'gold wide');
        }
        return h + '</div>';
      }
      h += '<div class="fn-final-p">🏮 ' + PDR.zhSpan(R.esc(PD.t(FINAL_NAME))) + '</div>' + small;
      if (v.step === 'fw') {
        if (!v.mineText) {
          h += R.cue('✍️', 'Everyone writes!', '每人都写', 'ph-task') + form('ff_' + (v.jokeK || 0)) + '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.locked(PD.L('Locked in ✓', '已提交'), '“' + R.esc(v.mineText) + '”' + (v.mineJoke ? ' 🛟' : '')) +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div><div class="center">' + R.timer(v.endAt) + '</div>';
        }
        return h + '</div>';
      }
      if (v.step === 'fv') {
        if (!v.voter) h += R.locked(PD.L('Nothing to vote for', '没有可以投的'), '👀 · ' + PD.L('look up', '看大屏幕'));
        else if (!v.locked) {
          var got = v.myVotes.length;
          h += R.cue('🗳️', 'Pick ' + v.cap + ' favorite' + (v.cap === 1 ? '' : 's'), '选' + v.cap + '个最好笑的', 'ph-task') +
            '<div class="fn-left" aria-label="' + PD.L('Votes used: ' + got + ' of ' + v.cap, '已投' + got + '票，共' + v.cap + '票') + '">🗳️ <b>' + got + '</b> / ' + v.cap + '</div>' +
            v.cards.map(function (c, k) {
              var on = v.myVotes.indexOf(k) >= 0;
              var label = '<span class="fn-tag">' + (on ? '✓' : (k + 1)) + '</span><span class="fn-atext">' + (c.hidden ? ('🙈 ' + PD.L('Hidden', '已隐藏')) : R.esc(c.text)) +
                (c.mine ? (' <small>' + PD.L('(yours)', '（你的）') + '</small>') : '') + (c.jinx ? (' <small>🙊 ' + PD.L('Jinx', '撞答案') + '</small>') : '') + '</span>';
              return c.ok ? '<button type="button" class="choice fn-ans' + (on ? ' on' : '') + '" data-act="g:fvote" data-v="' + k + '" aria-pressed="' + on + '">' + label + '</button>' : '<div class="choice fn-ans none">' + label + '</div>';
            }).join('') +
            R.gbtn(('🔒 ' + PD.L('Lock in my votes', '确定')), 'flock', '', 'gold wide', got ? '' : ' disabled') + hideBox();
        } else {
          h += R.locked(PD.L('Votes locked ✓', '已投票'), v.myVotes.map(function (k) { return '#' + (k + 1); }).join(', ')) +
            '<div class="muted center">' + (v.left ? '⏳ ' + v.left : '✅ ' + PD.L('All in!', '都好了！')) + '</div>' + hideBox();
        }
        return h + '<div class="center">' + R.timer(v.endAt) + '</div></div>';
      }
      if (v.step === 'fd') return h + R.lookUp('🥁') + '</div>';
      if (v.step === 'fr') {
        h += v.myCard >= 0 ? '<div class="ph-result ' + (v.gain ? 'good' : '') + '">' + R.ptsBig(v.gain) + '<div>' + (v.won ? ('🎉 ' + PD.L('You got the last laugh!', '你笑到最后！')) : '✍️ #' + (v.myCard + 1)) + '</div></div>' : R.lookUp('👀');
        if (v.leader) h += R.gbtn(('🏆 ' + PD.L('Results', '看结果')), 'next', 'f', 'gold wide');
        return h + '</div>';
      }
      return h + R.lookUp('') + '</div>';
    }
  };

  // ---------- mode pick (leader, or the VIP for a stuck leader) ----------
  function chooseMode(api, which) {
    var g = api.g;
    if (g.mode) return;
    api.clearTimer('mode');
    g.mode = which === 'quick' ? 'quick' : 'all';
    if (g.mode === 'quick') Q.start(api); else allStart(api);
  }
  var MODES = {
    all: { en: 'Everyone writes', zh: '人人都写', py: 'rénrén dōu xiě' },
    quick: { en: 'Quick head to head', zh: '快速对决', py: 'kuàisù duìjué' }
  };
  function modeHost(v, R) {
    return ('<div class="rg-funny host-game"><div class="hg-big"><span aria-hidden="true">🎲</span> ' + PD.L('How do we play?', '怎么玩？') + '</div>') +
      '<div class="fn-modes"><div class="fn-mode card on"><div class="fn-mt">✍️ ' + PDR.zhSpan(R.esc(PD.t(MODES.all))) + '</div>' +
      '<div class="hg-line" aria-label="' + PD.L('Round 1: two people answer each prompt, everyone else votes. Then the Last laugh final: everyone writes and votes for 3 favorites. About 3 minutes.', '第一轮：每题两人写，其他人投票。然后是“最后一笑”决赛：人人都写，每人投3个最喜欢的。大约3分钟。') + '">' + PD.L('Pairs write, all vote · 🏮 final · ⏱️ ~3 min', '两人写，大家投 · 🏮 决赛 · ⏱️ 约3分钟') + '</div></div>' +
      '<div class="fn-mode card"><div class="fn-mt">⚡ ' + PDR.zhSpan(R.esc(PD.t(MODES.quick))) + '</div>' +
      '<div class="hg-line" aria-label="' + PD.L('Up to 3 pairs write once, no final. About 2 minutes.', '最多3组各写一次，没有决赛。大约2分钟。') + '">' + PD.L('Pairs write once · ⏱️ ~2 min', '两人各写一次 · ⏱️ 约2分钟') + '</div></div></div>' +
      '<div class="hg-line">📱 ' + PD.L(R.esc(R.leaderName()) + ' picks', R.esc(R.leaderName()) + '来选') + ' · ' + R.readyClock(v.endAt, { label: PD.L('Everyone writes starts by itself in', '马上自动开始“人人都写”') }) + '</div></div>';
  }
  function modePhone(v, R) {
    var h = '<div class="rg-funny phone-game">';
    if (v.canPick) {
      h += R.cue('🎲', 'How do we play?', '怎么玩？', 'ph-task') + (v.leader ? '' : '<div class="muted">⭐ ' + PD.L('VIP: pick for ' + R.esc(v.leaderName), '房主：帮' + R.esc(v.leaderName) + '选') + '</div>') +
        R.gbtn('✍️ ' + R.esc(PD.t(MODES.all)) + '<br><small>' + PD.L('🏮 final · ~3 min', '🏮 决赛 · 约3分钟') + '</small>', 'mode', 'all', 'gold wide') +
        R.gbtn('⚡ ' + R.esc(PD.t(MODES.quick)) + '<br><small>' + PD.L('1 round · ~2 min', '1轮 · 约2分钟') + '</small>', 'mode', 'quick', 'ghost wide') +
        '<div class="muted center" aria-label="' + PD.L('Everyone writes starts by itself in', '马上自动开始“人人都写”') + '">⏱️ ' + R.timer(v.endAt) + '</div>';
    } else h += R.lookUp('🎲 ' + PD.L(R.esc(v.leaderName) + ' is picking how to play', R.esc(v.leaderName) + '在选玩法'));
    return h + '</div>';
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Funniest answer', zh: '最搞笑答案', py: 'zuì gǎoxiào dá\'àn' },
    blurb: { en: 'Everyone writes funny answers on their phones, then a Last laugh final. Or a quick head to head.', zh: '人人在手机上写搞笑答案，最后来个“最后一笑”决赛。也可以快速对决。' },
    color: '#ff4f81',
    minPlayers: 3,
    scoreFunny: scoreFunny,
    jinxKey: jinxKey,
    buildEdges: buildEdges,

    start: function (api) {
      var g = api.g;
      g.mode = null;
      g.step = 'mode';
      api.setTimer('mode', MODE_MS);
    },
    onPlayers: function (api) {
      var g = api.g;
      if (!g.mode || g.finished) return;
      return (g.mode === 'quick' ? Q : A).onPlayers(api);
    },
    act: function (api, pid, a, v) {
      var g = api.g;
      if (g.finished || !api.inGame(pid)) return;
      if (!g.mode) {
        if (a === 'mode' && (pid === api.leader.id || api.isVip(pid)) && (v === 'all' || v === 'quick')) chooseMode(api, v);
        return;
      }
      return (g.mode === 'quick' ? Q : A).act(api, pid, a, v);
    },
    onTimer: function (api, name) {
      var g = api.g;
      if (g.finished) return;
      if (!g.mode) { if (name === 'mode') chooseMode(api, 'all'); return; }
      return (g.mode === 'quick' ? Q : A).onTimer(api, name);
    },
    hostView: function (api) {
      var g = api.g;
      if (!g.mode) return { step: 'mode', endAt: api.timerEnd('mode') };
      var v = (g.mode === 'quick' ? Q : A).hostView(api);
      v.mode = g.mode;
      return v;
    },
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      if (!g.mode) return { step: 'mode', endAt: api.timerEnd('mode'), leader: isL, leaderName: api.leader.name, canPick: isL || api.isVip(pid) };
      var v = (g.mode === 'quick' ? Q : A).phoneView(api, pid);
      v.mode = g.mode;
      return v;
    },
    renderHost: function (v, R) {
      if (v.step === 'mode') return modeHost(v, R);
      return v.mode === 'all' ? A.renderHost(v, R) : Q.renderHost(v, R);
    },
    renderPhone: function (v, R) {
      if (v.step === 'mode') return modePhone(v, R);
      return v.mode === 'all' ? A.renderPhone(v, R) : Q.renderPhone(v, R);
    },

    css: [
      '.rg-funny .fn-round,.rg-funny .fn-final-t{text-align:center;font-family:var(--font-head);font-weight:700;font-size:var(--host-body);color:var(--red-dark)}',
      '.rg-funny .fn-final-t{font-size:clamp(28px,4.6vh,48px)}',
      '.rg-funny .fn-py{font-size:.6em;color:var(--ink-soft);font-weight:600}',
      '.rg-funny .fn-voters{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}',
      '.rg-funny .fn-fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px;width:100%;max-width:1240px;margin:0 auto}',
      '.rg-funny .fn-fcard{position:relative;background:var(--surface);border-radius:var(--radius-lg);box-shadow:var(--shadow);padding:14px 14px 12px 60px;min-height:84px;overflow-wrap:anywhere;word-break:break-word}',
      '.rg-funny .fn-fcard.win{box-shadow:0 0 0 5px var(--gold),0 6px 0 var(--gold-dark)}',
      '.rg-funny .fn-fcard.none .fn-ftext{color:var(--ink-soft)}',
      '.rg-funny .fn-ftag{position:absolute;left:12px;top:14px;width:38px;height:38px;border-radius:50%;background:var(--red-btn);color:var(--on-strong);display:flex;align-items:center;justify-content:center;font:900 20px var(--font-head)}',
      '.rg-funny .fn-fcard .fn-crown{width:38px;top:-18px}',
      '.rg-funny .fn-ftext{font-family:var(--font-head);font-weight:700;font-size:clamp(20px,3vh,34px);line-height:1.2}',
      '.rg-funny .fn-fgrid.many .fn-ftext{font-size:clamp(17px,2.4vh,26px)}',
      '.rg-funny .fn-jx{font-size:.7em;color:var(--red-dark)}',
      '.rg-funny .fn-ffoot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;font-weight:800;font-size:clamp(16px,2.2vh,24px)}',
      '.rg-funny .fn-fby{display:flex;align-items:center;flex-wrap:wrap;gap:4px;min-width:0}',
      '.rg-funny .fn-fn{white-space:nowrap;color:var(--red-dark);font-weight:900}',
      '.rg-funny .fn-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;width:100%;max-width:1200px;margin:0 auto}',
      '.rg-funny .fn-mode{padding:22px 24px}',
      '.rg-funny .fn-mode.on{box-shadow:0 0 0 5px var(--gold),0 6px 0 var(--gold-dark)}',
      '.rg-funny .fn-mt{font-family:var(--font-head);font-weight:700;font-size:var(--host-body);margin-bottom:6px}',
      '.rg-funny.phone-game .fn-ans.none{opacity:1;color:var(--ink-soft);background:var(--surface)}',
      '.rg-funny.phone-game .fn-left{text-align:center;font-size:20px;font-weight:800;margin:4px 0 8px}',
      '.rg-funny.phone-game .fn-dots{color:var(--red-dark);letter-spacing:2px;white-space:nowrap}',
      '.rg-funny.phone-game .fn-final-p{text-align:center;font-weight:800;font-size:18px;color:var(--red-dark)}',
      '.rg-funny.phone-game .fn-vip{margin-top:12px;padding:10px 12px;text-align:center}',
      '.rg-funny.phone-game .fn-vip .row{justify-content:center;flex-wrap:wrap;gap:8px;margin-top:8px}',
      '.rg-funny.phone-game .fn-vip .btn{min-height:56px}',
      '.rg-funny.phone-game .fn-ans.on{background:var(--gold);box-shadow:0 0 0 3px var(--ink) inset}',
      '.rg-funny .fn-of{text-align:center;font-weight:800;font-size:var(--host-body);color:var(--ink-soft)}',
      '.rg-funny .fn-hprompt{border-top:6px solid #ff4f81}',
      '.rg-funny .fn-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;width:100%;max-width:1200px;margin:0 auto}',
      '.rg-funny .fn-card{position:relative;background:var(--surface);border-radius:var(--radius-lg);box-shadow:var(--shadow);padding:24px 24px 20px 88px;min-height:140px;overflow-wrap:anywhere;word-break:break-word}',
      '.rg-funny .fn-card.none .fn-text{color:var(--ink-soft);font-style:italic}',
      '.rg-funny .fn-card.win{box-shadow:0 0 0 5px var(--gold),0 6px 0 var(--gold-dark)}',
      '.rg-funny .fn-tag{position:absolute;left:20px;top:22px;width:52px;height:52px;border-radius:50%;background:var(--red-btn);color:var(--on-strong);display:flex;align-items:center;justify-content:center;font:900 28px var(--font-head)}',
      '.rg-funny .fn-crown{position:absolute;right:16px;top:-22px;width:48px}',
      '.rg-funny .fn-crown svg{width:100%;height:auto}',
      '.rg-funny .fn-text{font-family:var(--font-head);font-weight:700;font-size:clamp(26px,4.4vh,52px);line-height:1.2}',
      '.rg-funny .fn-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px}',
      '.rg-funny .fn-by{display:flex;align-items:center;gap:8px;font-weight:800;font-size:var(--host-name);min-width:0}',
      '.rg-funny .fn-n{font-weight:900;font-size:var(--host-name);white-space:nowrap;color:var(--red-dark)}',
      '.rg-funny .fn-gain{margin-top:6px;font-weight:900;font-size:var(--host-body);color:var(--good-text)}',
      '.rg-funny .fn-gain.note{color:var(--ink-soft);font-weight:700;opacity:1}', /* info text: full-strength --ink-soft (>= 4.5:1), never faded */
      '.rg-funny .fn-banner{text-align:center;font-family:var(--font-head);font-weight:700;font-size:var(--host-title)}',
      '.rg-funny.phone-game .fn-form{display:flex;flex-direction:column;gap:8px}',
      '.rg-funny.phone-game textarea{width:100%;min-height:110px;resize:none;border-radius:var(--radius-btn);border:3px solid var(--ink);background:var(--surface);padding:12px 14px;font-size:20px;line-height:1.35}',
      '.rg-funny.phone-game .fn-note{font-size:14px}',
      '.rg-funny.phone-game .fn-ans{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:88px;text-align:left;padding:14px 16px;margin:0 0 10px;font-size:21px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;word-break:break-word}',
      '.rg-funny.phone-game .fn-ans .fn-tag{position:static;flex:0 0 44px;width:44px;height:44px;font-size:22px}',
      '.rg-funny.phone-game .fn-atext{flex:1;min-width:0}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
