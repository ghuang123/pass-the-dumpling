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
    var lines = [{ text: L + ' acted out ' + n + ' word' + (n === 1 ? '' : 's') + (g.deck ? ' (' + g.deck.name.en + ')' : ''), pts: n ? '+' + n + ' ' + L : '' }];
    var tally = {}, order = [];
    (g.results || []).forEach(function (r) {
      if (r.kind !== 'got' || r.undone) return;
      if (!tally[r.by]) { tally[r.by] = 0; order.push(r.by); }
      tally[r.by]++;
    });
    order.sort(function (a, b) { return tally[b] - tally[a]; }).forEach(function (id) {
      lines.push({ text: api.name(id) + ' guessed ' + tally[id] + ' word' + (tally[id] === 1 ? '' : 's'), pts: '+' + tally[id] + ' ' + api.name(id) });
    });
    var fouls = (g.results || []).filter(function (r) { return r.kind === 'foul'; }).length;
    if (fouls) lines.push({ text: fouls + (fouls === 1 ? ' foul (talked or said the word)' : ' fouls (talked or said the word)'), pts: 'no points' });
    api.finish({ title: n ? n + ' word' + (n === 1 ? '' : 's') + ' acted out!' : 'Time\'s up!', lines: lines });
  }

  // ---------- render pieces ----------
  function recapList(lst, buzzer, R) {
    var rows = (lst || []).map(function (r) {
      var ok = r.kind === 'got';
      var note = ok ? 'guessed by ' + R.esc(R.name(r.by)) : r.kind === 'skip' ? 'skipped · 跳过' : r.kind === 'foul' ? 'foul, no points · 犯规' : 'undone, no points · 已撤销';
      return '<li class="' + (ok ? 'ok' : 'no') + '"><span class="mk">' + (ok ? '✓' : '✗') + '</span>' + R.esc(r.w ? r.w.en : '') +
        (r.w && r.w.zh ? ' <span class="zh" lang="zh-Hans">' + R.esc(r.w.zh) + '</span>' : '') + '<small class="ch-by">' + note + '</small></li>';
    });
    if (buzzer) rows.push('<li class="no buzz"><span class="mk">✗</span>' + R.esc(buzzer.en) + (buzzer.zh ? ' <span class="zh" lang="zh-Hans">' + R.esc(buzzer.zh) + '</span>' : '') + '<small class="ch-by">at the buzzer · 时间到</small></li>');
    return rows.length ? '<ul class="wlist ch-list">' + rows.join('') + '</ul>' : '<div class="muted center">No words this time.</div>';
  }
  function lastLine(last, R, seq) {
    if (!last || !last.w) return '';
    return '<div class="ch-last pop" data-seq="' + seq + '">✓ ' + R.esc(last.w.en) + (last.w.zh ? ' <span lang="zh-Hans">' + R.esc(last.w.zh) + '</span>' : '') +
      ' <small>guessed by ' + R.esc(R.name(last.by)) + '</small></div>';
  }
  function rulesRows(R) {
    return '<ul class="ch-rules">' +
      '<li><span class="ic">🤐</span><span>No talking, no sounds, no mouthing.<span class="zh" lang="zh-Hans">不说话、不出声、不做口型。</span></span></li>' +
      '<li><span class="ic">🚫</span><span>No pointing at things in the room, no spelling in the air (too easy!).<span class="zh" lang="zh-Hans">不能指房间里的东西，不能在空中写字（太简单了！）。</span></span></li>' +
      '<li><span class="ic">⏭️</span><span>Up to ' + MAX_SKIPS + ' skips. Talked? Foul: no points.<span class="zh" lang="zh-Hans">最多跳过' + MAX_SKIPS + '次。说话了？犯规：没有分。</span></span></li>' +
      '</ul>';
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Act it out', zh: '比划猜词', py: 'bǐhua cāi cí' },
    blurb: { en: 'Act out as many words as you can. No talking! {t:90} seconds.', zh: '不说话，表演出来！{t:90}秒。' }, // ×1.5 on Extended, filled by the shell
    color: '#e23b2e',
    minPlayers: 3,

    start: function (api) {
      api.g.step = 'category';
      api.setTimer('pick', PICK_MS);
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      if (g.finished) return;
      if (a === 'start' && g.step === 'ready' && (pid === api.leader.id || (api.isVip && api.isVip(pid)))) return beginCount(api); // the VIP can start for a stuck actor
      if (pid !== api.leader.id) return; // otherwise only the actor drives this game
      v = v == null ? '' : String(v);
      if (a === 'cat') return chooseDeck(api, v);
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
      if (name === 'pick') return chooseDeck(api, '');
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
      var v = { step: g.step, deck: g.deck || null, secs: playSecs(api), actor: api.leader.id };
      if (g.step === 'category') v.endAt = api.timerEnd('pick');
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
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, deck: g.deck || null, secs: playSecs(api) };
      if (g.step === 'category') {
        v.endAt = api.timerEnd('pick');
        if (isL) { v.decks = (api.decks || []).map(function (d) { return { id: d.id, name: d.name, color: d.color, n: d.words.length }; }); v.buzz = 'cat'; }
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
      var h = '<div class="rg-charades host-game">';
      var L = R.esc(R.leaderName());
      var cat = v.deck ? '<span class="ch-cat">' + R.esc(v.deck.name.en) + (v.deck.name.zh ? ' · <span lang="zh-Hans">' + R.esc(v.deck.name.zh) + '</span>' : '') + '</span>' : '';
      if (v.step === 'category') {
        h += '<div class="ch-actor">' + R.av(v.actor, 'l', { bob: true }) + '</div>' +
          '<div class="hg-big">' + L + ' is picking a category · 选类别</div><div class="hg-line muted">' + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'ready') {
        h += '<div class="ch-actor">' + R.av(v.actor, 'l', { bob: true }) + '</div>' + cat +
          '<div class="hg-big">Only ' + L + ' sees the word!</div>' +
          '<div class="hg-line" lang="zh-Hans">只有' + L + '能看到词！大家看表演，大声猜！</div>' + rulesRows(R) +
          '<div class="hg-line">' + v.secs + ' seconds · +1 for ' + L + ' and +1 for whoever guesses</div>' +
          R.readyClock(v.endAt, { tick: true, big: true });
      } else if (v.step === 'count') {
        h += '<div class="hg-count-in">' + R.countIn(v.endAt) + '</div><div class="hg-big">Watch ' + L + '! 看表演！</div>';
      } else if (v.step === 'play') {
        h += '<div class="ch-host-play">' +
          '<div class="ch-host-top">' + cat + '<span class="ch-left">Skips left ' + v.skipsLeft + ' · Fouls left ' + v.foulsLeft + '</span></div>' +
          '<div class="ch-host-mid"><div class="ch-actor">' + R.av(v.actor, 'xl', { bob: true }) + '<div class="ch-act-n">' + L + '</div></div>' +
          '<div class="ch-host-timer">' + (v.timeUp ? '<span class="rtimer big low">0</span>' : R.timer(v.endAt, { big: true, tick: true })) + '</div>' +
          '<div class="ch-got">✓ ' + v.got + '<small>words · 个词</small></div></div>' +
          (v.picking ? '<div class="ch-status pop" data-seq="' + v.seq + '">' + L + ' is picking who guessed it… · 谁猜对了？</div>' :
            v.last ? lastLine(v.last, R, v.seq) : '<div class="ch-status">Watch ' + L + ' and shout your guesses! · 大声猜！</div>') +
          (v.timeUp ? '<div class="hg-line">Time\'s up! The pick still counts. 时间到！</div>' : '<div class="hg-line muted">No talking, no sounds! · 不许出声！</div>') +
          '</div>';
      } else {
        h += '<div class="hg-big">Time\'s up! ' + v.got + ' acted out · 时间到</div>' + recapList(v.list, v.buzzer, R) +
          '<div class="hg-line muted">' + L + ' checks the list (Oops fixes a wrong pick), then shows the points.</div>';
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-charades phone-game' + (v.step === 'play' && v.leader ? ' ch-acting' : '') + '">';
      var L = R.esc(v.leaderName);
      if (v.step === 'category') {
        if (v.leader) h += '<div class="ph-task">Pick a category · 选一个类别<br><small>You act it out. No talking!</small></div>' + R.deckGrid(v.decks, 'cat');
        else h += R.lookUp(L + ' is picking a category');
      } else if (v.step === 'ready') {
        if (v.leader) {
          h += '<div class="ph-task">You act! Only you see the word. 只有你能看到词</div>' + rulesRows(R) +
            '<div class="muted center">' + v.secs + ' seconds · +1 for you and +1 for whoever guesses</div>' + R.readyClock(v.endAt) + R.gbtn('Start · 开始', 'start', '', 'primary wide tall');
        } else {
          h += '<div class="ph-task">Watch ' + L + ' and shout your guess!</div><div class="card">English or Chinese, guess fast and often. ' +
            '<span lang="zh-Hans">看表演，用中文或英文大声猜！</span></div>' + R.lookUp(L + ' is getting ready' + (v.endAt ? ' · starts in ' + R.timer(v.endAt) : '')) +
            (v.vip ? R.gbtn('Start for ' + L + ' · 帮忙开始', 'start', '', 'ghost wide') : '');
        }
      } else if (v.step === 'count') {
        h += '<div class="ph-count">' + R.countIn(v.endAt) + '</div><div class="ph-task center">' + (v.leader ? 'Get ready to act! No sounds! 准备表演！' : 'Watch ' + L + '! 看表演！') + '</div>';
      } else if (v.step === 'play') {
        var top = '<div class="ch-top">' + (v.timeUp ? '<span class="rtimer low">0</span>' : R.timer(v.endAt, { tick: true })) + '<span class="ch-n">✓ ' + v.got + '</span></div>';
        if (v.leader && v.picking) {
          h += top + '<div class="ph-task">Who guessed it? · 谁猜对了？<br><small>' + R.esc(v.word ? v.word.en : '') + (v.timeUp ? ' · time\'s up, this pick still counts' : ' · the clock is still running') + '</small></div>' +
            R.choiceGrid(v.others, 'who', { none: 'Nobody · 没有人 (back to the word)' });
        } else if (v.leader) {
          h += top + '<div class="ch-hint">Act it out! No sounds! · 表演出来，不出声！</div>' +
            '<div class="card ch-word" aria-live="polite" data-seq="' + v.seq + '">' + R.bi(v.word, 'xl') + '</div>' +
            '<div class="ch-main">' + R.gbtn('✓ Got it · 猜对了', 'got', v.seq, 'jade ch-gotbtn') + '</div>' +
            '<div class="ch-row">' +
            R.gbtn('⏭ Skip · 跳过 <small>' + v.skipsLeft + ' left</small>', 'skip', v.seq, 'ghost', v.skipsLeft > 0 ? '' : ' disabled') +
            R.gbtn('🚫 Foul · 犯规 <small>' + v.foulsLeft + ' left</small>', 'foul', v.seq, 'ghost', v.foulsLeft > 0 ? '' : ' disabled') +
            R.gbtn('↶ Oops · 撤销', 'undo', v.seq, 'ghost', v.canUndo ? '' : ' disabled') + '</div>';
        } else {
          h += top + '<div class="ph-task center">Watch ' + L + ' and shout your guess!<br><span lang="zh-Hans">看' + L + '表演，大声猜！</span></div>' +
            '<div class="card ch-count-card"><div class="ch-big">✓ ' + v.got + '</div><div class="muted">words guessed · 猜对了</div></div>' +
            (v.picking ? '<div class="muted center">' + L + ' is picking who guessed it…</div>' : (v.last ? lastLine(v.last, R, v.seq) : '')) + R.lookUp('');
        }
      } else {
        h += '<div class="ph-task">Time\'s up! ' + v.got + ' acted out · 时间到</div>';
        if (v.leader) { // buttons first, the list (often long) after
          h += R.gbtn('See points · 看分数', 'done', '', 'gold wide');
          if (v.canUndo) h += R.gbtn('↶ Oops, undo the last Got it · 撤销', 'undo', '', 'ghost wide');
        } else h += R.lookUp(L + ' checks the list, then shows the points. ' + R.timer(v.endAt));
        h += recapList(v.list, v.buzzer, R);
      }
      return h + '</div>';
    },

    css: [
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
