/* Who's most likely 谁最可能 — game room version.
   Everyone votes at the same time on their own phone. The host shows anonymous counts, fewest first.
   +1 to every voter who picked a top vote-getter (ties: any of them). +2 to the leader if their secret
   prediction is a top vote-getter. Votes and the prediction never leave the host except to their owner. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'mostlikely';
  var VOTE_SECS = 30, PROMPT_MS = 20000, BAR_MS = 1100, DONE_MS = 15000;
  var FALLBACK = [
    { en: 'Who is most likely to fall asleep first tonight?', zh: '今晚谁最可能先睡着？', py: 'Jīnwǎn shéi zuì kěnéng xiān shuìzháo?' },
    { en: 'Who is most likely to take the last dumpling?', zh: '谁最可能吃掉最后一个饺子？', py: 'Shéi zuì kěnéng chīdiào zuìhòu yí gè jiǎozi?' }
  ];

  function titleFor(p) {
    var en = 'The family pick', zh = '';
    var m = /^\s*who(?:'s|\s+is|\s+would\s+be)?\s+(most likely to\s+.*?)\s*[?？]?\s*$/i.exec((p && p.en) || '');
    if (m) en = m[1].charAt(0).toUpperCase() + m[1].slice(1);
    if (p && p.zh && p.zh.indexOf('谁') >= 0) zh = p.zh.replace('谁', '').replace(/[?？]\s*$/, '');
    return { en: en, zh: zh };
  }
  function valid(api, pid) { return api.players.some(function (p) { return p.id === pid; }); }

  function beginVote(api) {
    var g = api.g;
    if (g.step !== 'prompt') return;
    api.clearTimer('prompt');
    g.step = 'vote';
    g.votes = {};
    g.prediction = null;
    api.setTimer('vote', api.secs(VOTE_SECS) * 1000);
    api.sfx('tap');
  }
  function allIn(api) {
    var g = api.g, act = api.activeIds();
    return act.length > 0 && act.every(function (id) { return !!g.votes[id]; });
  }
  function tally(api) {
    var g = api.g;
    if (g.step !== 'vote') return;
    api.clearTimer('vote');
    var counts = {};
    Object.keys(g.votes).forEach(function (voter) { var t = g.votes[voter]; counts[t] = (counts[t] || 0) + 1; });
    var bars = Object.keys(counts).map(function (id) { return { id: id, n: counts[id] }; });
    // seat order breaks equal counts so the reveal is stable; fewest first, top last
    var seat = {};
    api.players.forEach(function (p, i) { seat[p.id] = i; });
    bars.sort(function (a, b) { return a.n - b.n || seat[b.id] - seat[a.id]; });
    var top = bars.length ? bars[bars.length - 1].n : 0;
    g.bars = bars;
    g.top = top;
    g.winners = bars.filter(function (b) { return b.n === top && top > 0; }).map(function (b) { return b.id; });
    g.voters = Object.keys(g.votes).length;
    g.shown = 0;
    if (!bars.length) { toPoints(api); return; }
    g.step = 'reveal';
    api.setTimer('rev', 1200);
    api.sfx('drum');
  }
  function crowdMin() { return (root.PDR && PDR.C && PDR.C.ML_CROWD_MIN) || 6; }
  function toPoints(api) {
    var g = api.g;
    g.step = 'points';
    g.right = [];
    // Owner's call (Dec 31): with fewer than 6 players the scoreboard would give away who voted for whom,
    // so the +1 for voting with the crowd is only given at 6+ players. The leader's prediction still scores.
    g.crowdPts = api.activeIds().length >= crowdMin();
    Object.keys(g.votes || {}).forEach(function (voter) {
      if (g.winners.indexOf(g.votes[voter]) >= 0) { g.right.push(voter); if (g.crowdPts) api.award(voter, 1); }
    });
    g.predRight = !!g.prediction && g.winners.indexOf(g.prediction) >= 0;
    if (g.predRight) api.award(api.leader.id, 2);
    api.setTimer('done', DONE_MS);
    api.sfx(g.winners.length ? 'good' : 'end');
  }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    var lines = [];
    var t = titleFor(g.prompt);
    if (g.winners && g.winners.length) {
      lines.push({ text: t.en + ': ' + g.winners.map(api.name).join(' & ') + ' (' + g.top + ' vote' + (g.top === 1 ? '' : 's') + ')' });
      // Counts only, never names: the card promises nobody sees who voted for whom. Each phone shows its own +1.
      if (g.crowdPts) lines.push({ text: g.right.length ? g.right.length + (g.right.length === 1 ? ' person' : ' people') + ' voted with the crowd' : 'Nobody voted with the crowd', pts: g.right.length ? '+1 each' : '' });
      else lines.push({ text: 'Under 6 players, votes stay fully secret: no crowd points' });
    } else lines.push({ text: 'No votes came in this time.' });
    lines.push({ text: api.leader.name + (g.prediction ? ' predicted ' + api.name(g.prediction) + (g.predRight ? ': right!' : ': not this time') : ' made no prediction'), pts: g.predRight ? '+2 ' + api.leader.name : '' });
    api.finish({ title: g.winners && g.winners.length === 1 ? api.name(g.winners[0]) + ' is most likely!' : (g.winners && g.winners.length ? 'It\'s a tie!' : 'Who\'s most likely'), lines: lines });
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Who\'s most likely', zh: '谁最可能', py: 'shéi zuì kěnéng' },
    blurb: { en: 'Everyone votes at once on their phone. Big anonymous reveal!', zh: '大家同时用手机秘密投票，最后揭晓！' },
    color: '#d6127e',
    minPlayers: 3,
    hidePointNames: true, // the shell never names who got points here (they'd show who voted with the crowd); each phone sees its own +1

    start: function (api) {
      var list = (api.data && Array.isArray(api.data.mostLikely) && api.data.mostLikely.length) ? api.data.mostLikely : FALLBACK;
      var p = api.draw(list, ID, 1)[0] || FALLBACK[0];
      api.g.prompt = { en: p.en, zh: p.zh || '', py: p.py || '' };
      api.g.step = 'prompt';
      api.setTimer('prompt', PROMPT_MS);
    },

    // Someone dropped or sat out: if everyone still here has voted, reveal now.
    onPlayers: function (api) { if (api.g.step === 'vote' && allIn(api)) tally(api); },

    act: function (api, pid, a, v) {
      var g = api.g;
      v = String(v || '');
      if (a === 'begin' && pid === api.leader.id) return beginVote(api);
      if (a === 'predict' && g.step === 'vote' && pid === api.leader.id && !g.prediction && valid(api, v)) { g.prediction = v; return; }
      if (a === 'vote' && g.step === 'vote' && api.inGame(pid) && !g.votes[pid] && valid(api, v)) {
        if (pid === api.leader.id && !g.prediction) return; // leader predicts first
        g.votes[pid] = v;
        api.sfx('tap');
        if (allIn(api)) tally(api);
        return;
      }
      if (a === 'next' && pid === api.leader.id && g.step === 'points') return finish(api);
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'prompt') return beginVote(api);
      if (name === 'vote') return tally(api);
      if (name === 'rev') {
        if (g.step === 'reveal') {
          g.shown++;
          if (g.shown < g.bars.length) { api.setTimer('rev', BAR_MS); api.sfx('tap'); }
          else { g.step = 'crown'; api.setTimer('rev', 2200); api.sfx('reveal'); }
          return;
        }
        if (g.step === 'crown') return toPoints(api);
      }
      if (name === 'done') return finish(api);
    },

    // Public: the prompt, who has voted (not for whom), then anonymous counts.
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, prompt: g.prompt, title: titleFor(g.prompt) };
      if (g.step === 'prompt') v.endAt = api.timerEnd('prompt');
      if (g.step === 'vote') {
        v.endAt = api.timerEnd('vote');
        v.voted = Object.keys(g.votes);
        v.expected = api.players.map(function (p) { return p.id; });
        v.active = api.activeIds();
      }
      if (g.step === 'reveal' || g.step === 'crown' || g.step === 'points') {
        v.bars = g.bars.slice(0, g.step === 'reveal' ? g.shown : g.bars.length);
        v.total = g.bars.length;
        v.max = g.top;
        v.voters = g.voters;
        if (g.step !== 'reveal') v.winners = g.winners;
      }
      if (g.step === 'points') {
        v.nRight = g.right.length; // a count, not names
        v.crowdPts = !!g.crowdPts;
        v.prediction = g.prediction;
        v.predRight = g.predRight;
        v.endAt = api.timerEnd('done');
      }
      return v;
    },

    // Private: only this phone's own vote (and the leader's own prediction).
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, prompt: g.prompt, leader: isL, leaderName: api.leader.name };
      if (g.step === 'prompt') v.endAt = api.timerEnd('prompt');
      if (g.step === 'vote') {
        v.endAt = api.timerEnd('vote');
        v.choices = api.players.map(function (p) { return p.id; });
        if (isL) v.myPrediction = g.prediction || null;
        v.myVote = g.votes[pid] || null;
        v.need = isL && !g.prediction ? 'predict' : (!g.votes[pid] ? 'vote' : '');
        v.waiting = api.activeIds().filter(function (id) { return !g.votes[id]; }).length;
        if (v.need) v.buzz = 'vote';
      }
      if (g.step === 'points') {
        v.myVote = (g.votes && g.votes[pid]) || null;
        v.gotIt = g.right.indexOf(pid) >= 0;
        v.crowdPts = !!g.crowdPts;
        v.winners = g.winners;
        if (isL) { v.myPrediction = g.prediction || null; v.predRight = g.predRight; }
        v.pts = (v.gotIt && v.crowdPts ? 1 : 0) + (isL && g.predRight ? 2 : 0);
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-mostlikely host-game">';
      h += '<div class="hg-prompt card">' + R.bi(v.prompt, 'xl') + '</div>';
      if (v.step === 'prompt') {
        h += '<div class="hg-line">' + R.esc(R.leaderName()) + ' reads it out loud · 大声读出来</div>' +
          '<div class="hg-line muted">Voting opens on every phone in ' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'vote') {
        h += '<div class="hg-row"><div class="hg-big">Vote on your phone! · 用手机投票</div>' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="hg-count">Votes in: <b>' + v.voted.length + '</b> / ' + v.active.length + '</div>' +
          '<div class="av-row">' + v.expected.map(function (id) {
            var done = v.voted.indexOf(id) >= 0;
            return '<div class="av-tick' + (done ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + '">' + R.av(id, 'm') +
              '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (done ? '✓' : '…') + '</span></div>';
          }).join('') + '</div>';
      } else {
        var max = Math.max(1, v.max || 1);
        h += '<div class="hg-bars">' + v.bars.map(function (b, i) {
          var win = v.winners && v.winners.indexOf(b.id) >= 0;
          var isNew = v.step === 'reveal' && i === v.bars.length - 1;
          return '<div class="hg-bar' + (win ? ' win' : '') + (isNew ? ' pop' : '') + '">' +
            '<div class="hg-bar-who">' + R.av(b.id, 's', { crown: win }) + '<span>' + R.esc(R.name(b.id)) + '</span></div>' +
            '<div class="hg-track"><div class="hg-fill" style="width:' + Math.round(100 * b.n / max) + '%"></div></div>' +
            '<div class="hg-n">' + b.n + '</div></div>';
        }).join('') + '</div>';
        if (v.step === 'reveal') h += '<div class="hg-drum">Drumroll… ' + (v.total - v.bars.length) + ' to go</div>';
        if (v.winners && v.winners.length) {
          h += '<div class="hg-winner pop">' + R.crown() + '<div class="hg-wname">' + v.winners.map(function (id) { return R.esc(R.name(id)); }).join(' & ') + '</div>' +
            '<div class="hg-wtitle">' + R.esc(v.title.en) + (v.title.zh ? ' · <span lang="zh-Hans">' + R.esc(v.title.zh) + '</span>' : '') + '</div>' +
            (v.winners.length > 1 ? '<div class="hg-line">It\'s a tie! Votes for any of them count.</div>' : '') + '</div>';
        }
        if (v.step === 'points') {
          h += '<ul class="list hg-pts">' +
            (v.crowdPts ? '<li><span class="pts">' + (v.nRight ? '+1 each' : '') + '</span>' + (v.nRight ? v.nRight + (v.nRight === 1 ? ' person' : ' people') + ' voted with the crowd. Your phone shows if it was you.' : 'Nobody voted with the crowd') + '</li>' : '<li>Under 6 players, votes stay fully secret: no crowd points.</li>') +
            '<li><span class="pts">' + (v.predRight ? '+2' : '') + '</span>' + R.esc(R.leaderName()) + ' predicted ' + (v.prediction ? R.esc(R.name(v.prediction)) + (v.predRight ? ': right!' : ': not this time') : 'nobody') + '</li>' +
            '</ul><div class="hg-line muted">Counts only. Nobody sees who voted for whom.</div>';
        }
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-mostlikely phone-game">';
      var small = '<div class="card ph-prompt">' + R.bi(v.prompt, 'm') + '</div>';
      if (v.step === 'prompt') {
        h += small;
        if (v.leader) h += '<div class="ph-task">Read it out loud, then open the voting.</div>' + R.gbtn('Open voting · 开始投票', 'begin', '', 'primary wide');
        else h += R.lookUp(R.esc(v.leaderName) + ' is reading it out loud');
      } else if (v.step === 'vote') {
        h += small;
        if (v.need === 'predict') {
          h += R.mascot('shh', 'mascot xs') + '<div class="ph-task">Secret prediction 🤫<br><small>Who will get the <b>most votes</b>? Then you vote.</small></div>' +
            R.choiceGrid(v.choices, 'predict', { self: false });
        } else if (v.need === 'vote') {
          h += R.mascot('shh', 'mascot xs') + '<div class="ph-task">Tap one name · 选一个人<br><small>You can pick anyone, even yourself.</small></div>' +
            R.choiceGrid(v.choices, 'vote', { self: true });
        } else {
          h += R.locked('Vote locked ✓ · 已投票', 'You picked ' + R.esc(R.name(v.myVote)) + (v.myPrediction ? ' · prediction: ' + R.esc(R.name(v.myPrediction)) : '')) +
            '<div class="muted center">' + (v.waiting ? 'Waiting on ' + v.waiting + ' more…' : 'All in!') + '</div>';
        }
        h += '<div class="center">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'reveal' || v.step === 'crown') {
        h += R.lookUp('The votes are coming in!');
      } else if (v.step === 'points') {
        h += '<div class="ph-result ' + (v.pts ? 'good' : '') + '">' +
          (v.myVote ? '<div>You voted for <b>' + R.esc(R.name(v.myVote)) + '</b>: ' + (v.gotIt ? (v.crowdPts ? '+1 ✓' : 'with the crowd ✓') : 'not the top pick') + '</div>' : '<div>No vote from you this time.</div>') +
          (v.leader ? '<div>Your prediction: <b>' + (v.myPrediction ? R.esc(R.name(v.myPrediction)) : 'none') + '</b>' + (v.predRight ? ': right! +2' : '') + '</div>' : '') +
          '<div class="ph-big">' + (v.pts ? '+' + v.pts + ' for you!' : 'No points this time') + '</div></div>';
        if (v.leader) h += R.gbtn('Next · 下一步', 'next', '', 'gold wide');
      }
      return h + '</div>';
    },

    css: [
      '.rg-mostlikely .hg-bars{display:flex;flex-direction:column;gap:14px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-mostlikely .hg-bar{display:grid;grid-template-columns:minmax(180px,28%) 1fr 64px;align-items:center;gap:16px}',
      '.rg-mostlikely .hg-bar-who{display:flex;align-items:center;gap:10px;font-weight:800;font-size:var(--host-name);min-width:0}',
      '.rg-mostlikely .hg-bar-who span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.rg-mostlikely .hg-track{height:36px;background:var(--surface);border-radius:var(--radius-pill);overflow:hidden;box-shadow:inset 0 0 0 3px var(--ml-edge,#f3c3d6)}',
      '.rg-mostlikely .hg-fill{height:100%;background:var(--ml-bar,#ff8fbf);border-radius:var(--radius-pill);transition:width .8s ease-out}',
      '.rg-mostlikely .hg-bar.win .hg-fill{background:var(--gold)}',
      '.rg-mostlikely .hg-n{font-size:var(--host-name);font-weight:900;text-align:right}',
      '.rg-mostlikely .hg-winner{text-align:center}',
      '.rg-mostlikely .hg-wname{font-family:var(--font-head);font-size:var(--host-word);font-weight:700;line-height:1.1}',
      '.rg-mostlikely .hg-wtitle{font-size:var(--host-body);font-weight:700}',
      '.rg-mostlikely .hg-pts{max-width:1100px;margin:0 auto;font-size:var(--host-body)}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
