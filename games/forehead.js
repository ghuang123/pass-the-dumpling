/* Phone on forehead 额头猜词 — game room version (Heads Up style).
   The leader holds their own phone on their forehead: the word shows big, tap RIGHT = got it, LEFT = pass.
   Every other phone shows the same word so clue givers across the room can read it.
   The host screen (which the leader can see) shows the timer and the score, never the live word.
   +1 to the leader per word guessed; the leader then picks the best clue giver (+1). */
(function (root) {
  'use strict';
  var PDR = root.PDR;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'forehead';
  var PICK_MS = 30000, READY_MS = 30000, COUNT_MS = 3000, RECAP_MS = 40000, BEST_MS = 30000, DEBOUNCE = 350, BATCH = 40;

  function roundSecs(api) {
    var s = api.settings.foreheadSecs === 90 ? 90 : 60;
    return api.settings.timers === 'extended' ? Math.max(90, s) : s;
  }
  function chooseDeck(api, id) {
    var g = api.g;
    if (g.step !== 'category') return;
    var decks = api.decks;
    var d = null;
    for (var i = 0; i < decks.length; i++) if (decks[i].id === id) d = decks[i];
    if (!d) d = decks[Math.floor(Math.random() * decks.length)];
    if (!d) d = { id: 'mixed', name: { en: 'Mixed', zh: '大杂烩', py: 'dà záhuì' }, words: [{ en: 'Dumplings', zh: '饺子', py: 'jiǎozi' }] };
    api.clearTimer('pick');
    g.deck = { id: d.id, name: d.name, color: d.color };
    g.words = api.draw(d.words, 'deck:' + d.id, BATCH).map(function (w) { return { en: w.en, zh: w.zh || '', py: w.py || '' }; });
    g.cur = 0;
    g.results = [];
    g.step = 'ready';
    api.setTimer('ready', READY_MS); // a leader who doesn't notice their phone can't stall the room
    api.sfx('tap');
  }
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
    var g = api.g, d = null;
    api.decks.forEach(function (x) { if (x.id === g.deck.id) d = x; });
    if (!d) return;
    var extra = api.draw(d.words, 'deck:' + d.id, BATCH).map(function (w) { return { en: w.en, zh: w.zh || '', py: w.py || '' }; });
    var last = g.words[g.words.length - 1];
    if (extra.length && last && extra[0].en === last.en) extra.push(extra.shift()); // never the same word twice in a row
    g.words = g.words.concat(extra);
  }
  function gotCount(g) { return (g.results || []).filter(function (r) { return r.ok; }).length; }
  function wordsList(g) {
    return (g.results || []).map(function (r) { return { w: g.words[r.i], ok: r.ok }; });
  }
  function finish(api, best) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    var n = gotCount(g);
    if (n) api.award(api.leader.id, n);
    var ln = api.leader.name;
    var lines = [{ text: { en: ln + ' guessed ' + n + ' word' + (n === 1 ? '' : 's') + (g.deck ? ' (' + g.deck.name.en + ')' : ''), zh: ln + '猜对了' + n + '个词' + (g.deck ? '（' + (g.deck.name.zh || g.deck.name.en) + '）' : '') }, pts: n ? '+' + n + ' ' + ln : '' }];
    if (best) { api.award(best, 1); lines.push({ text: { en: 'Best clues: ' + api.name(best), zh: '最佳提示：' + api.name(best) }, pts: '+1 ' + api.name(best) }); }
    else lines.push({ text: { en: 'Best clues: nobody picked this time.', zh: '最佳提示：这次没选。' } });
    api.finish({ title: n ? { en: n + ' word' + (n === 1 ? '' : 's') + ' guessed!', zh: '猜对了' + n + '个词！' } : { en: 'Time\'s up!', zh: '时间到！' }, lines: lines });
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Phone on forehead', zh: '额头猜词', py: 'étóu cāi cí' },
    blurb: { en: 'Leader holds their phone on their forehead. Everyone shouts clues. {fh} seconds.', zh: '主持人把手机放在额头上，大家给提示。{fh}秒。' }, // {fh} = the real round (60 / 90 s), filled by the shell
    color: '#ff6a13',
    minPlayers: 3,

    start: function (api) {
      api.g.step = 'category';
      api.setTimer('pick', PICK_MS);
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      var isL = pid === api.leader.id;
      if (a === 'start' && g.step === 'ready' && (isL || (api.isVip && api.isVip(pid)))) return beginCount(api); // the VIP can start for a stuck leader
      if (!isL) return; // otherwise only the leader drives this game
      if (a === 'cat') return chooseDeck(api, String(v || ''));
      if ((a === 'got' || a === 'pass') && g.step === 'play') {
        var t = api.now();
        if (g.lastTap && t - g.lastTap < DEBOUNCE) return; // double tap counts once
        g.lastTap = t;
        g.results.push({ i: g.cur, ok: a === 'got' });
        g.seq = (g.seq || 0) + 1;
        g.cur++;
        if (g.cur >= g.words.length - 2) moreWords(api);
        api.sfx(a === 'got' ? 'good' : 'skip');
        return;
      }
      if (a === 'undo' && g.step === 'recap' && g.results.length && !g.undone) {
        var last = g.results[g.results.length - 1];
        last.ok = !last.ok;
        g.undone = true;
        return;
      }
      if (a === 'tobest' && g.step === 'recap') {
        api.clearTimer('recap');
        g.step = 'best';
        api.setTimer('best', BEST_MS);
        return;
      }
      if (a === 'best' && g.step === 'best') {
        var who = String(v || '');
        if (who === 'none') return finish(api, null);
        if (api.others.some(function (p) { return p.id === who; })) return finish(api, who);
        return; // the leader can't pick themself
      }
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (name === 'pick') return chooseDeck(api, '');
      if (name === 'ready') return beginCount(api);
      if (name === 'go' && g.step === 'count') {
        g.step = 'play';
        api.setTimer('play', roundSecs(api) * 1000);
        api.sfx('good');
        return;
      }
      if (name === 'play' && g.step === 'play') {
        g.step = 'recap';
        g.buzzer = current(g); // the word on screen at the buzzer doesn't count
        api.setTimer('recap', RECAP_MS);
        api.sfx('end');
        return;
      }
      if (name === 'recap' && g.step === 'recap') {
        g.step = 'best';
        api.setTimer('best', BEST_MS);
        return;
      }
      if (name === 'best' && g.step === 'best') return finish(api, null);
    },

    // Public. NEVER includes the live word (the leader can see the host screen).
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, deck: g.deck || null, secs: roundSecs(api) };
      if (g.step === 'category') v.endAt = api.timerEnd('pick');
      if (g.step === 'ready') v.endAt = api.timerEnd('ready');
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = api.timerEnd('play');
        v.got = gotCount(g);
        v.passed = g.results.length - v.got;
        var last = g.results[g.results.length - 1];
        v.last = last ? (last.ok ? 'got' : 'pass') : null;
        v.seq = g.seq || 0;
      }
      if (g.step === 'recap' || g.step === 'best') {
        v.list = wordsList(g);
        v.buzzer = g.buzzer || null;
        v.got = gotCount(g);
        v.undone = !!g.undone;
      }
      return v;
    },

    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, deck: g.deck || null, secs: roundSecs(api) };
      if (g.step === 'category') {
        v.endAt = api.timerEnd('pick');
        if (isL) { v.decks = api.decks.map(function (d) { return { id: d.id, name: d.name, color: d.color, n: d.words.length }; }); v.buzz = 'cat'; }
      }
      if (g.step === 'ready') {
        v.endAt = api.timerEnd('ready');
        if (isL) v.buzz = 'ready';
        else if (api.isVip && api.isVip(pid)) v.vip = true;
      }
      if (g.step === 'count') v.endAt = api.timerEnd('go');
      if (g.step === 'play') {
        v.endAt = api.timerEnd('play');
        v.word = current(g);   // leader: on the forehead, facing out. Others: so they can give clues.
        v.got = gotCount(g);
        v.seq = g.seq || 0;
      }
      if (g.step === 'recap' || g.step === 'best') {
        v.list = wordsList(g);
        v.buzzer = g.buzzer || null;
        v.got = gotCount(g);
        if (isL) {
          v.canUndo = !!g.results.length && !g.undone && g.step === 'recap';
          var lr = g.results[g.results.length - 1];
          v.lastOk = lr ? lr.ok : null;
          if (g.step === 'best') { v.others = api.others.map(function (p) { return p.id; }); v.buzz = 'best'; }
        }
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-forehead host-game">';
      var L = R.esc(R.leaderName());
      if (v.step === 'category') {
        h += R.cue('🗂️', L + ' picks a category', L + '选类别', 'hg-big') + '<div class="hg-line muted">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'ready') {
        h += R.cue('📱', L + ': phone on forehead!', L + '：把手机举在额头上', 'hg-big') +
          (R.pics('forehead', 'big') || PD.L('<ol class="hg-steps"><li>Phone on forehead, screen facing out. No peeking!</li><li>Everyone else: read the word on <b>your</b> phone and shout clues.</li><li>' + L + ': tap the <b>right</b> side for got it, <b>left</b> to pass.</li></ol>',
            '<ol class="hg-steps"><li>手机放在额头上，屏幕朝外，不许偷看！</li><li>其他人：看<b>自己</b>手机上的词，大声给提示。</li><li>' + L + '：点<b>右边</b>是猜对，点<b>左边</b>是跳过。</li></ol>')) +
          '<div class="hg-line" aria-label="' + (v.deck ? R.esc(PD.t(v.deck.name)) + PD.L(', ', '，') : '') + PD.L(v.secs + ' seconds, +1 per word', v.secs + '秒，每个词+1') + '">' + (v.deck ? '🗂️ ' + R.esc(PD.t(v.deck.name)) + ' · ' : '') + '⏱️ ' + v.secs + PD.L(' s', '秒') + ' · ✅ +1</div>' +
          R.readyClock(v.endAt, { tick: true, big: true });
      } else if (v.step === 'count') {
        h += '<div class="hg-count-in">' + R.countIn(v.endAt) + '</div>' + R.cue('📱', 'Forehead, ' + L + '!', L + '，举到额头上！', 'hg-big');
      } else if (v.step === 'play') {
        h += '<div class="fh-host-play"><div class="fh-host-timer">' + R.timer(v.endAt, { big: true, tick: true }) + '</div>' +
          '<div class="fh-host-score"><div class="fh-got">✓ ' + v.got + '</div><div class="fh-pass" aria-label="' + PD.L('Passed ', '跳过') + v.passed + '">⏭ ' + v.passed + '</div></div>' +
          (v.last ? '<div class="fh-last ' + v.last + ' pop" data-seq="' + v.seq + '">' + (v.last === 'got' ? PD.L('GOT IT!', '猜对了！') : PD.L('PASS', '跳过')) + '</div>' : '<div class="fh-last">' + PD.L('Go!', '开始！') + '</div>') +
          R.cue('🗣️', 'Clue! Don\'t say it', '别说出这个词', 'hg-line') + '</div>';
      } else {
        h += '<div class="hg-big" aria-label="' + PD.L('Time\'s up! ' + v.got + ' guessed', '时间到！猜对' + v.got + '个') + '">⏰ ' + PD.L('Time\'s up!', '时间到！') + ' ✅ ' + v.got + '</div>' + R.wordList(v.list, v.buzzer) +
          (v.step === 'best' ? R.cue('🌟', L + ' picks the best clue', L + '选最佳提示', 'hg-line') : R.cue('📋', L + ' checks the list', L + '检查清单', 'hg-line muted'));
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-forehead phone-game' + (v.step === 'play' ? ' fh-playing' + (v.leader ? ' fh-leader' : '') : '') + '">';
      if (v.step === 'category') {
        if (v.leader) h += R.cue('🗂️', 'Pick a category', '选一个类别', 'ph-task') + R.deckGrid(v.decks, 'cat');
        else h += R.lookUp('🗂️ ' + PD.L(R.esc(v.leaderName) + ' is picking a category', R.esc(v.leaderName) + '在选类别'));
      } else if (v.step === 'ready') {
        if (v.leader) {
          h += R.cue('📱', 'You guess!', '你来猜', 'ph-task') +
            (R.pics('forehead', 'sm') || PD.L('<ol class="ph-steps"><li>Tap Start, then hold this phone on your forehead, screen facing out.</li><li>Listen to the clues and shout your guess.</li><li>Tap the <b>right</b> side: got it. <b>Left</b> side: pass.</li></ol>',
              '<ol class="ph-steps"><li>点开始，然后把手机举在额头上，屏幕朝外。</li><li>听提示，大声猜。</li><li>点<b>右边</b>：猜对。点<b>左边</b>：跳过。</li></ol>')) +
            '<div class="muted center" aria-label="' + PD.L(v.secs + ' seconds, +1 per word', v.secs + '秒，每个词+1') + '">⏱️ ' + v.secs + PD.L(' s', '秒') + ' · ✅ +1</div>' + R.readyClock(v.endAt) + R.gbtn(('▶ ' + PD.L('Start', '开始')), 'start', '', 'primary wide tall');
        } else {
          h += R.cue('🗣️', 'Give clues!', '给提示', 'ph-task') + R.cue('🤐', 'Don\'t say the word', '别说出这个词', 'card') + R.lookUp('📱 ' + R.esc(v.leaderName) + (v.endAt ? ' · ⏱️ ' + R.timer(v.endAt) : '')) +
            (v.vip ? R.gbtn('▶ ' + PD.L('Start for ' + R.esc(v.leaderName), '帮' + R.esc(v.leaderName) + '开始'), 'start', '', 'ghost wide') : '');
        }
      } else if (v.step === 'count') {
        h += '<div class="ph-count">' + R.countIn(v.endAt) + '</div><div class="ph-task center">' + (v.leader ? ('📱 ' + PD.L('Forehead now!', '举到额头上！')) : ('🗣️ ' + PD.L('Get ready!', '准备给提示'))) + '</div>';
      } else if (v.step === 'play') {
        if (v.leader) {
          h += '<div class="fh-zones"><button type="button" class="fh-zone left" data-act="g:pass" data-sfx="skip" aria-label="' + PD.L('Pass', '跳过') + '">◀ ' + PD.L('PASS', '跳过') + '</button>' +
            '<button type="button" class="fh-zone right" data-act="g:got" data-sfx="good" aria-label="' + PD.L('Got it', '猜对') + '">' + PD.L('GOT IT', '猜对') + ' ▶</button></div>' +
            '<div class="fh-card" aria-live="polite">' + R.bi(v.word, 'xl') + '</div>' +
            '<div class="fh-top">' + R.timer(v.endAt, { tick: true }) + '<span class="fh-n">✓ ' + v.got + '</span></div>';
        } else {
          h += '<div class="fh-top">' + R.timer(v.endAt) + '<span class="fh-n">✓ ' + v.got + '</span></div>' +
            '<div class="fh-clue">🗣️ ' + PD.L('Give clues to ' + R.esc(v.leaderName) + ' · don\'t say the word', '给' + R.esc(v.leaderName) + '提示 · 别说出这个词') + '</div>' +
            '<div class="card fh-card-other" data-seq="' + v.seq + '">' + R.bi(v.word, 'xl') + '</div>';
        }
      } else {
        // The leader's buttons come FIRST (the word list can be 10-15 rows); the list follows for checking.
        h += '<div class="ph-task" aria-label="' + PD.L('Time\'s up! ' + v.got + ' guessed', '时间到！猜对' + v.got + '个') + '">⏰ ' + PD.L('Time\'s up!', '时间到！') + ' ✅ ' + v.got + '</div>';
        if (v.leader && v.step === 'recap') {
          h += '<div class="fh-actions">' + R.gbtn(('🌟 ' + PD.L('Best clue', '选最佳提示')), 'tobest', '', 'gold wide', ' aria-label="' + PD.L('Next: best clue giver', '下一步：选最佳提示') + '"') +
            (v.canUndo ? R.gbtn(('↶ ' + PD.L('Undo last', '撤销')), 'undo', '', 'ghost wide', ' aria-label="' + (v.lastOk ? PD.L('Undo last: count it as a pass', '撤销上一个：算跳过') : PD.L('Undo last: count it as got', '撤销上一个：算猜对')) + '"') : '') + '</div>' +
            ('<div class="muted">📋 ' + PD.L('Check below', '看下面') + '</div>');
        } else if (v.leader && v.step === 'best') {
          h += R.cue('🌟', 'Best clues? +1', '谁的提示最好？', 'ph-task') + R.choiceGrid(v.others, 'best', { none: PD.L('Nobody', '没有人') });
        } else if (v.step === 'best') h += R.lookUp('🌟 ' + PD.L(R.esc(v.leaderName) + ' picks the best clue', R.esc(v.leaderName) + '选最佳提示'));
        else h += R.lookUp('📋 ' + PD.L(R.esc(v.leaderName) + ' is checking the list', R.esc(v.leaderName) + '在检查清单'));
        h += R.wordList(v.list, v.buzzer);
      }
      return h + '</div>';
    },

    css: [
      '.rg-forehead .fh-host-play{display:flex;flex-direction:column;align-items:center;gap:18px}',
      '.rg-forehead .fh-host-timer .rtimer{font-size:clamp(80px,16vh,180px);min-width:2.2em;height:2.2em}',
      '.rg-forehead .fh-host-score{display:flex;gap:28px;align-items:baseline;font-weight:900}',
      '.rg-forehead .fh-got{font-size:clamp(48px,9vh,110px);color:var(--good-text)}',
      '.rg-forehead .fh-pass{font-size:clamp(24px,4vh,44px);color:var(--ink-soft)}',
      '.rg-forehead .fh-last{font-family:var(--font-head);font-size:clamp(36px,7vh,80px);font-weight:700;padding:8px 28px;border-radius:var(--radius)}',
      '.rg-forehead .fh-last.got{background:var(--good-bg);color:var(--good-text)}',
      '.rg-forehead .fh-last.pass{background:var(--pass-bg);color:var(--ink)}',
      '.rg-forehead.fh-playing.fh-leader{position:fixed;inset:0;z-index:50;background:var(--fh-bg);color:var(--fh-ink);padding:0}',
      '.rg-forehead .fh-zones{position:absolute;inset:0;display:flex}',
      '.rg-forehead .fh-zone{flex:1;border:0;font:800 22px var(--font-head);color:var(--fh-ink);display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:calc(24px + var(--safe-b));background:transparent}',
      '.rg-forehead .fh-zone span{font-size:18px}',
      '.rg-forehead .fh-zone.left:active{background:var(--pass-bg)}',
      '.rg-forehead .fh-zone.right:active{background:var(--good-bg)}',
      '.rg-forehead .fh-card{position:absolute;left:12px;right:12px;top:50%;transform:translateY(-50%);pointer-events:none;text-align:center;background:var(--surface);color:var(--ink);border-radius:var(--radius-lg);padding:24px 12px;box-shadow:var(--shadow)}',
      '.rg-forehead .fh-top{display:flex;justify-content:space-between;align-items:center;gap:12px}',
      '.rg-forehead.fh-leader .fh-top{position:absolute;top:calc(10px + var(--safe-t));left:12px;right:12px;pointer-events:none}',
      '.rg-forehead .fh-n{font:900 28px var(--font-head)}',
      '.rg-forehead .fh-clue{font-weight:800;font-size:20px;text-align:center}',
      '.rg-forehead .fh-card-other{text-align:center;padding:28px 12px}',
      '.rg-forehead .fh-actions{display:flex;flex-direction:column;gap:10px}'
    ].join('\n')
  });
})(typeof window !== 'undefined' ? window : globalThis);
