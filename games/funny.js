/* Funniest answer 最搞笑答案 — game room version (Quiplash style, everyone has a phone).
   The leader's turn has M = min(3, floor(N/2)) head-to-head matchups. 2M writers (the leader always writes;
   the rest rotate across the night) each get one prompt shared with one opponent and write at the same time
   on their own phones. Then, matchup by matchup, the host shows the prompt and the two answers as A/B with no
   names, everyone who didn't write that prompt votes on their phone, and the host reveals votes and authors.
   Points: +1 per vote. Sweep (every vote, 2+ voters) +2. Jinx (identical answers) 0 for both.
   An unchanged "Need an idea?" answer earns half (rounded down). A writer with no answer shows "(no answer)"
   and the other answer gets every voter's vote, without the sweep bonus.
   Secrets: an answer goes only to its own writer's phone until its matchup's vote; authors stay off every
   view until that matchup's reveal; a ballot goes only to its own voter. */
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
  // "Need an idea?" answers: short, readable to English and Chinese speakers.
  var IDEAS = [
    'A dancing dumpling 跳舞的饺子',
    'Grandma\'s slippers 奶奶的拖鞋',
    'Way too much soy sauce 酱油太多了',
    'A karaoke machine 卡拉OK机',
    'Stinky tofu 臭豆腐',
    'A very confused panda 一只很迷茫的熊猫',
    'Free bubble tea forever 永远免费的奶茶',
    'Socks with sandals 袜子配凉鞋',
    'A tiny angry chicken 一只生气的小鸡',
    'Fifty plastic bags 五十个塑料袋',
    'A nap that lasts all year 睡一整年的午觉',
    'Uncle\'s dad jokes 舅舅的冷笑话',
    'One more bowl of rice 再来一碗饭',
    'A rice cooker with feelings 有感情的电饭锅',
    'The TV remote, again 又是遥控器',
    'Mahjong at midnight 半夜打麻将',
    'A goldfish wearing sunglasses 戴墨镜的金鱼',
    'Too many red envelopes 红包太多了'
  ];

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
      var tag = (g.mu.length > 1 ? 'Prompt ' + (i + 1) + ': ' : '');
      if (!r) { lines.push({ text: tag + api.name(au[0]) + ' vs ' + api.name(au[1]) + ': not played', pts: '' }); return; }
      if (r.kind === 'jinx') { lines.push({ text: tag + 'Jinx! ' + api.name(au[0]) + ' & ' + api.name(au[1]) + ' wrote the same answer', pts: 'no points' }); return; }
      if (r.kind === 'none') { lines.push({ text: tag + 'No answers from ' + api.name(au[0]) + ' or ' + api.name(au[1]), pts: '' }); return; }
      var order = r.winIdx === 1 ? [1, 0] : [0, 1];
      var ans = [g.ans[au[0]], g.ans[au[1]]];
      order.forEach(function (k) {
        var who = api.name(au[k]);
        var txt = ans[k] ? '"' + ans[k].text + '"' : '(no answer)';
        lines.push({
          text: tag + who + ': ' + txt + ' (' + r.n[k] + ' vote' + (r.n[k] === 1 ? '' : 's') +
            (r.sweep && k === r.winIdx ? ', sweep +2' : '') + (r.idea[k] && ans[k] ? ', idea answer: half' : '') + ')',
          pts: r.gain[k] ? '+' + r.gain[k] + ' ' + who : ''
        });
      });
    });
    var pts = api.points(), best = null, top = 0;
    Object.keys(pts).forEach(function (id) { if (pts[id] > top) { top = pts[id]; best = id; } else if (pts[id] === top) best = null; });
    api.finish({ title: best ? api.name(best) + ' is the funniest!' : 'Funniest answer', lines: lines });
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Funniest answer', zh: '最搞笑答案', py: 'zuì gǎoxiào dá\'àn' },
    blurb: { en: 'Head-to-head funny answers on your phones. Vote for the funnier one!', zh: '两两对决写搞笑答案，大家投票选更好笑的！' },
    color: '#ff4f81',
    minPlayers: 3,
    scoreFunny: scoreFunny,
    jinxKey: jinxKey,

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
      var of = v.total > 1 && v.idx >= 0 ? '<div class="fn-of">Prompt ' + (v.idx + 1) + ' of ' + v.total + ' · 第' + (v.idx + 1) + '题</div>' : '';
      if (v.step === 'write') {
        h += '<div class="hg-row"><div class="hg-big">Writers, write on your phone! · 用手机写答案</div>' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="hg-line">' + (v.total > 1 ? v.total + ' prompts, two writers each. ' : 'Two writers, one prompt. ') + 'Everyone else votes next. 其他人等一下投票。</div>' +
          '<div class="hg-count">Answers in: <b>' + v.done.length + '</b> / ' + v.writers.length + '</div>' +
          '<div class="av-row">' + v.writers.map(function (id) {
            var done = v.done.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm') +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '✍️') + '</span></div>';
          }).join('') + '</div>';
        return h + '</div>';
      }
      if (!v.prompt) return h + '<div class="hg-big">Funniest answer · 最搞笑答案</div></div>';
      h += of + '<div class="hg-prompt card fn-hprompt">' + R.bi(v.prompt, 'l') + '</div>';
      var res = v.res;
      if (v.step === 'reveal' && res && res.kind === 'jinx') {
        h += '<div class="fn-banner pop">🙊 Jinx! 撞答案！</div>' +
          '<div class="fn-cards"><div class="fn-card win"><div class="fn-text">' + R.esc(v.answers[0]) + '</div>' +
          '<div class="fn-by">' + R.av(v.authors[0], 's') + R.esc(R.name(v.authors[0])) + ' &amp; ' + R.av(v.authors[1], 's') + R.esc(R.name(v.authors[1])) + ' both wrote this!</div></div></div>' +
          '<div class="hg-line">Same answer: no vote, no points. 答案一样：不投票，都没有分。</div>';
      } else if (v.step === 'reveal' && res && res.kind === 'none') {
        h += '<div class="fn-banner">Nobody answered this one · 没人回答</div><div class="hg-line muted">No points. On to the next!</div>';
      } else {
        h += '<div class="fn-cards">' + [0, 1].map(function (k) {
          var txt = v.answers[k];
          var rv = v.step === 'reveal' && res;
          var win = rv && res.winIdx === k;
          var body = '<div class="fn-card' + (win ? ' win pop' : '') + (txt ? '' : ' none') + '"><span class="fn-tag">' + LBL[k] + '</span>' +
            (win ? '<span class="fn-crown" aria-hidden="true">' + R.crown() + '</span>' : '') +
            '<div class="fn-text">' + (txt ? R.esc(txt) : '(no answer · 没有答案)') + '</div>';
          if (rv) {
            body += '<div class="fn-foot"><span class="fn-by">' + R.av(v.authors[k], 's', { crown: win }) + R.esc(R.name(v.authors[k])) + '</span>' +
              '<span class="fn-n">' + res.n[k] + ' vote' + (res.n[k] === 1 ? '' : 's') + '</span></div>' +
              (res.gain[k] ? '<div class="fn-gain">+' + res.gain[k] + (res.idea[k] && txt ? ' (idea answer: half · 用了提示：减半)' : '') + '</div>' :
                (res.idea[k] && txt && res.n[k] ? '<div class="fn-gain note">idea answer: half · 用了提示：减半</div>' : ''));
          }
          return body + '</div>';
        }).join('') + '</div>';
        if (v.step === 'vote') {
          h += '<div class="hg-row"><div class="hg-big">Vote on your phone! · 用手机投票</div>' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
            '<div class="hg-count">Votes in: <b>' + v.voted.length + '</b> / ' + v.expected.filter(function (id) { return v.active.indexOf(id) >= 0; }).length + '</div>' +
            '<div class="av-row">' + v.expected.map(function (id) {
              var done = v.voted.indexOf(id) >= 0;
              return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 's') +
                '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '…') + '</span></div>';
            }).join('') + '</div><div class="hg-line muted">Who wrote which? Secret until the reveal. 谁写的？揭晓前保密。</div>';
        } else if (v.step === 'drum') {
          h += '<div class="hg-drum">🥁 Drumroll… 揭晓中</div>';
        } else if (v.step === 'reveal' && res) {
          var line = '';
          if (res.kind === 'default') line = 'Only one answer came in, so it gets every vote (no sweep bonus). 只有一个答案，全部票归它（没有全票奖励）。';
          else if (res.sweep) line = '<b>Sweep! 全票通过 +2</b>';
          else if (res.tie) line = 'It\'s a tie! Both keep their votes. 平局！';
          else if (res.winIdx < 0) line = 'No votes this time. 这次没有人投票。';
          h += '<div class="fn-banner pop">' + (res.winIdx >= 0 ? '🎉 ' + R.esc(R.name(v.authors[res.winIdx])) + ' wins! · 赢了！' : (res.tie ? '🤝 Tie! 平局' : '')) + '</div>' +
            (line ? '<div class="hg-line">' + line + '</div>' : '');
        }
      }
      if (v.step === 'reveal') h += '<div class="hg-line muted">' + (v.last ? 'Last one! Results next' : 'Next prompt in') + ' ' + R.timer(v.endAt) + '</div>';
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-funny phone-game">';
      var LBL = ['A', 'B'];
      var small = v.prompt ? '<div class="card ph-prompt fn-pprompt">' + R.bi(v.prompt, 'm') + '</div>' : '';
      if (v.step === 'write') {
        if (v.writer && !v.mine) {
          var key = 'fnw' + (v.ideaK || 0);
          h += '<div class="ph-task">Write a funny answer ✍️ · 写一个搞笑答案<br><small>Secret. English or 中文. Be kind!</small></div>' + small +
            '<form data-form="g:write" class="fn-form"><textarea name="v" data-keep="' + key + '" maxlength="' + MAX + '" rows="3" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Type in English or 中文" aria-label="Your funny answer">' +
            (v.ideaText ? R.esc(v.ideaText) : '') + '</textarea>' +
            '<div class="count-small"><span data-count-for="' + key + '">' + (v.ideaText ? chars(v.ideaText).length : 0) + '</span> / ' + MAX + '</div>' +
            '<div class="form-msg" role="status">' + (v.bad ? 'Try another word 🙂 · 换个说法' : R.esc((R.ui && R.ui.msg) || '')) + '</div>' +
            '<button type="submit" class="btn gold wide">Lock it in · 确定</button></form>' +
            R.gbtn('💡 Need an idea? · 没灵感？', 'idea', '', 'ghost wide') +
            '<div class="muted center fn-note">Idea answers earn half points unless you change them. 用提示不改只得一半分。</div>' +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else if (v.writer) {
          h += small + R.locked('Locked in ✓ · 已提交', '“' + R.esc(v.mine) + '”' + (v.mineIdea ? ' · idea answer: half points' : '')) +
            '<div class="muted center">' + (v.left ? 'Waiting on ' + v.left + ' more writer' + (v.left === 1 ? '' : 's') + '…' : 'All in!') + '</div>' +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else {
          h += R.lookUp(v.nWriters + ' writers are writing… you vote next! 准备投票') +
            '<div class="muted center">' + (v.left ? v.left + ' still writing' : 'All in!') + ' · ' + R.timer(v.endAt) + '</div>';
        }
        return h + '</div>';
      }
      var of = v.total > 1 && v.idx >= 0 ? '<div class="muted center">Prompt ' + (v.idx + 1) + ' of ' + v.total + '</div>' : '';
      if (v.step === 'vote') {
        h += of + small;
        if (v.writer) {
          h += R.locked('Your answer is up! · 你的答案在大屏幕上', v.mine ? '“' + R.esc(v.mine) + '” · you can\'t vote on this one' : 'You didn\'t answer this one in time.') +
            '<div class="muted center">' + (v.left ? 'Waiting on ' + v.left + ' vote' + (v.left === 1 ? '' : 's') + '…' : 'All in!') + '</div>';
        } else if (v.myVote == null) {
          h += '<div class="ph-task">Tap the funnier answer 🤭 · 选更好笑的<br><small>Secret vote. You don\'t know who wrote which.</small></div>' +
            [0, 1].map(function (k) {
              return '<button type="button" class="choice fn-ans" data-act="g:vote" data-v="' + k + '"><span class="fn-tag">' + LBL[k] + '</span><span class="fn-atext">' + R.esc(v.answers[k] || '') + '</span></button>';
            }).join('');
        } else {
          h += R.locked('Vote locked ✓ · 已投票', 'You picked ' + LBL[v.myVote]) +
            '<div class="muted center">' + (v.left ? 'Waiting on ' + v.left + ' more…' : 'All in!') + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'drum') {
        h += R.lookUp('Drumroll… who wrote which?');
      } else if (v.step === 'reveal') {
        if (v.kind === 'jinx') h += R.lookUp(v.writer ? 'Jinx! You both wrote the same answer. No points. 撞答案！' : 'Jinx! Same answer twice. 撞答案！');
        else if (v.kind === 'none') h += R.lookUp('Nobody answered this one.');
        else if (v.writer) {
          h += '<div class="ph-result ' + (v.gain ? 'good' : '') + '">' +
            '<div>' + (v.mine ? 'Your answer: “' + R.esc(v.mine) + '”' : 'No answer from you this time.') + '</div>' +
            (v.sweep ? '<div><b>Sweep! 全票通过 +2</b></div>' : '') + (v.half && v.gain ? '<div>Idea answer: half points</div>' : '') +
            '<div class="ph-big">' + (v.gain ? '+' + v.gain + ' for you!' : (v.won ? 'You won!' : 'No points this time')) + '</div></div>';
        } else {
          h += R.lookUp(v.myVote != null ? 'You voted ' + LBL[v.myVote] + (v.pickedWinner ? ': the winner! 选中了！' : '') : 'See who wrote which!');
        }
        if (v.leader) h += R.gbtn(v.last ? 'Results · 看结果' : 'Next prompt · 下一题', 'next', String(v.idx), 'gold wide');
      } else {
        h += R.lookUp('');
      }
      return h + '</div>';
    },

    css: [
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
