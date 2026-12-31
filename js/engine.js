/* Pass the Dumpling — game room engine (host-authoritative, no DOM).
   The host screen runs one engine. Phones send small actions; the engine keeps the whole state and sends each
   phone only what that phone may see. Works in node with a fake clock and the loopback transport.

   var host = PDR.createHost({ code, clock?, resume?, save?(json), onAvatar?(id, dataUrl|null), onChange?() });
   host.attach(conn)            // any transport connection (see transport.js)
   host.act('host', a, v)       // the host screen's own buttons (same powers as the VIP)
   host.hostView()              // public view for the host screen
   host.phoneView(pid)          // what one phone sees (used by tests)
   host.state()                 // raw state (tests, persistence)
   host.destroy()
*/
(function (root) {
  'use strict';
  var PDR = root.PDR = root.PDR || {};
  var PD = root.PD = root.PD || {};

  var C = PDR.C = {
    MIN_P: 3, MAX_P: 12, NAME_MAX: 12, WISH_MAX: 80,
    HEARTBEAT_MS: 12000,     // no message from a phone for this long = disconnected
    AWAY_MS: 120000,         // disconnected this long = sitting out automatically
    LEADER_WAIT_MS: 60000,   // leader gone this long = VIP gets Wait / Skip turn / Lead later
    AUTO_MS: 20000,          // results / board auto-advance
    INTRO_MS: 15000,
    SPIN_MS: 3200,
    RULES_MS: 25000, RULES_REPEAT_MS: 12000,
    WISH_MS: 90000,
    REVEAL_STEP_MS: 5000,
    WINNER_MS: 25000,
    TURN_MS: 75000,          // leader hasn't spun or chosen: the game spins for them
    BROWSE_MS: 60000,        // the leader opened the Choose list or tapped a game: at least this long before the auto-spin
    REFLECT_MS: 150000,      // halfway reflection ends by itself (the VIP can tap Done sooner)
    TICK_MS: 200,
    PHOTO_MAX: 61440 * 1.4
  };
  var HOST = 'host';
  var OUTFITS = ['red', 'gold', 'jade', 'pink', 'sky', 'lavender'];
  var ACCS = ['none', 'scarf', 'lantern', 'orange'];
  // Painted figurine (cosmetic only, see avatar.js): body style + '<style>-<outfit>' body key, carried beside outfit / acc.
  var FIG_STYLES = ['feminine', 'masculine', 'neutral'];
  function figOk(f) { return typeof f === 'string' && f.length <= 40 && /^(feminine|masculine|neutral)-[a-z]+(-[a-z]+)?$/.test(f); }
  var CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I, no O (and no digits at all, so no 0 or 1)
  var RUDE_CODES = /^(ANAL|ANUS|ARSE|BUTT|COCK|CRAP|CUNT|DAMN|DICK|DUMB|DYKE|FAGS|FART|FUCK|FUKK|GAYS|HELL|HOMO|JERK|JIZZ|KILL|KKKK|NAZI|NUDE|PAKI|PCP|PEEN|PENS|PISS|POOP|PORN|PUBE|PUKE|PUSS|RAPE|SCUM|SEXY|SHAG|SHAT|SHIT|SLAG|SLUT|SMUT|SPAZ|SUCK|TITS|TURD|TWAT|UGLY|WANK|WHOR|XXXX)$/;

  // ---------- small helpers ----------
  function rnd(n) { return Math.floor(Math.random() * n); }
  function randId(prefix, n) { var s = prefix || ''; var a = 'abcdefghijkmnpqrstuvwxyz23456789'; for (var i = 0; i < (n || 8); i++) s += a[rnd(a.length)]; return s; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function shuffle(a) { return PD.shuffle ? PD.shuffle(a) : a.slice(); }
  function newCode() {
    for (var t = 0; t < 200; t++) {
      var c = '';
      for (var i = 0; i < 4; i++) c += CODE_LETTERS[rnd(CODE_LETTERS.length)];
      if (!RUDE_CODES.test(c)) return c;
    }
    return 'PDKG';
  }
  PDR.newCode = newCode;
  PDR.validCode = function (c) { return /^[A-HJ-NP-Z]{4}$/.test(String(c || '').toUpperCase()); };

  // Light family filter for typed text (names, wishes). Not a full filter; blocks the obvious ones.
  var BAD_EN = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|dick|dicks|cock|cocks|pussy|asshole\w*|bastard\w*|slut\w*|whore\w*|fag\w*|nigg\w*|retard\w*|porn\w*|penis|vagina|boobs?|tits|wank\w*|twat\w*|rape\w*|nazi\w*)\b/i;
  var BAD_ZH = /(操你|他妈|她妈|妈的|傻逼|傻b|煞笔|草泥马|狗日|贱人|婊子|鸡巴|屌|滚蛋|去死|王八蛋|混蛋|白痴|脑残|骚货)/i;
  function cleanText(s) {
    s = String(s || '');
    var squash = s.replace(/[\s._\-*]+/g, '');
    return !(BAD_EN.test(s) || BAD_EN.test(squash.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/\$/g, 's')) || BAD_ZH.test(squash));
  }
  PDR.cleanText = cleanText;
  function tidyName(s) {
    s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    var chars = Array.from ? Array.from(s) : s.split('');
    return chars.slice(0, C.NAME_MAX).join('').trim();
  }
  PDR.tidyName = tidyName;

  var realClock = {
    now: function () { return Date.now(); },
    setInterval: function (f, ms) { return setInterval(f, ms); },
    clearInterval: function (id) { clearInterval(id); }
  };

  // =====================================================================
  PDR.createHost = function (opts) {
    opts = opts || {};
    var clock = opts.clock || realClock;
    var S;
    var conns = {};      // connId -> { conn, pid, last, lastSeen }
    var photos = {};     // pid -> data URL (memory only, never saved)
    var changeFns = [];
    var dirty = false;
    var destroyed = false;

    function now() { return clock.now(); }

    function freshState(code) {
      return {
        v: 1, code: code || newCode(), rev: 0, savedAt: now(),
        phase: 'lobby',
        players: [],      // join order
        order: [],        // seat / turn order (non-watchers)
        settings: { laps: 1, timers: 'normal', foreheadSecs: 60, locked: false, sound: true },
        night: null,
        game: null,
        timers: {},       // shell timers: name -> endAt
        pause: null,      // { reason: 'leader'|'few', at, since, choices }
        sfx: { name: '', seq: 0 },
        spin: null,
        rulesInfo: null,
        welcome: null,    // { names, until }
        nightNo: 0
      };
    }

    if (opts.resume && opts.resume.v === 1 && opts.resume.code) {
      S = opts.resume;
      // Downtime counts as a pause: shift every timer by the time the host was away.
      var gap = Math.max(0, now() - (S.savedAt || now()));
      shiftTimers(gap);
      S.players.forEach(function (p) { p.connected = false; p.discAt = now(); });
      S.pause = null;
      if (S.night) PD.setDrawHistory && PD.setDrawHistory(S.night.draws || (S.night.draws = {}));
    } else {
      S = freshState(opts.code);
    }

    // ---------- lookups ----------
    function player(id) { for (var i = 0; i < S.players.length; i++) if (S.players[i].id === id) return S.players[i]; return null; }
    function isAway(p) { return !!p && !p.connected && p.discAt && now() - p.discAt > C.AWAY_MS; }
    function participants() { // in the night (not watchers, not waiting to join), seat order
      return S.order.map(player).filter(function (p) { return p && !p.watcher && !p.pending; });
    }
    function activePlayers() { return participants().filter(function (p) { return p.connected && !p.sitting; }); }
    function vipId() {
      for (var i = 0; i < S.players.length; i++) {
        var p = S.players[i];
        if (p.connected && !p.watcher && !p.pending) return p.id;
      }
      return null;
    }
    function leaderId() {
      var n = S.night;
      if (!n || ['turn', 'spin', 'rules', 'game'].indexOf(S.phase) < 0) return null;
      return n.turnOrder[n.turn] || null;
    }
    function score(id) { return (S.night && +S.night.scores[id]) || 0; }
    function sortedScores() {
      return participants().map(function (p, i) { return { p: p, i: i, s: score(p.id) }; })
        .sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    }
    function rankOf(sorted, s) { var r = 1; sorted.forEach(function (x) { if (x.s > s) r++; }); return r; }
    function pub(p) { return p ? { id: p.id, name: p.name, outfit: p.outfit, acc: p.acc || 'none', style: p.style || '', fig: p.fig || '' } : null; }
    function eligibleGames() {
      var n = participants().filter(function (p) { return !p.sitting; }).length;
      return PDR.games.filter(function (g) { return (g.minPlayers || 3) <= Math.max(n, C.MIN_P); });
    }
    function gameMeta(def) {
      return def ? { id: def.id, name: def.name, blurb: def.blurb, color: def.color, minPlayers: def.minPlayers } : null;
    }

    // ---------- timers ----------
    function setTimer(name, ms) { S.timers[name] = now() + ms; }
    function clearTimers() { S.timers = {}; }
    function shiftTimers(ms) {
      if (!ms) return;
      Object.keys(S.timers || {}).forEach(function (k) { S.timers[k] += ms; });
      if (S.game && S.game.timers) Object.keys(S.game.timers).forEach(function (k) { S.game.timers[k] += ms; });
      if (S.spin) S.spin.until += ms;
    }
    function sfx(name) { S.sfx = { name: name, seq: (S.sfx.seq || 0) + 1 }; }

    function setPhase(p) {
      S.phase = p;
      clearTimers();
      dirty = true;
    }

    // ---------- night flow ----------
    function startNight(withIntro) {
      admitPending(true);
      var ids = participants().map(function (p) { return p.id; });
      var order = [];
      for (var l = 0; l < S.settings.laps; l++) order = order.concat(ids);
      var scores = {};
      ids.forEach(function (id) { scores[id] = 0; });
      var prevLast = S.night ? S.night.lastGameId : null;
      S.nightNo = (S.nightNo || 0) + 1;
      S.night = {
        turnOrder: order, turn: 0, scores: scores, turnStart: null,
        bag: [], lastGameId: prevLast, current: null,
        reflectAt: Math.max(1, Math.floor(order.length / 2)), reflectDone: false, reflect: null,
        wishes: [], wished: {}, history: [], lastResult: null, revealIdx: 0, played: {},
        draws: (S.night && S.night.draws) || {}
      };
      if (PD.setDrawHistory) PD.setDrawHistory(S.night.draws);
      S.game = null;
      sfx('reveal');
      if (withIntro) { setPhase('intro'); setTimer('intro', C.INTRO_MS); }
      else beginTurn();
    }

    function admitPending(silent) {
      var names = [];
      S.players.forEach(function (p) {
        if (!p.pending) return;
        p.pending = false;
        if (S.night) {
          S.night.scores[p.id] = S.night.scores[p.id] || 0;
          if (S.night.turn < S.night.turnOrder.length) S.night.turnOrder.push(p.id);
        }
        names.push(p.name);
      });
      if (names.length && !silent) S.welcome = { names: names, until: now() + 8000 };
    }

    function beginTurn() {
      var n = S.night;
      admitPending();
      S.game = null; S.spin = null; S.rulesInfo = null;
      while (n.turn < n.turnOrder.length) {
        var L = player(n.turnOrder[n.turn]);
        if (!L || L.watcher || L.sitting || isAway(L)) {
          n.history.push({ turn: n.turn, leader: L ? L.id : null, game: null, points: {}, skipped: true, why: 'away' });
          n.turn++;
          continue;
        }
        break;
      }
      if (n.turn >= n.turnOrder.length) {
        if (!n.reflectDone) enterReflect(); else enterWish();
        return;
      }
      setPhase('turn');
      // Owner's call (Dec 31): picking a game is not timed. No auto-spin; the VIP or the big screen can spin for a stuck leader.
      dirty = true;
    }

    function doSpin() {
      var n = S.night;
      var sid = pickNextGame();
      if (!sid) return false;
      n.current = sid;
      S.spin = { game: sid, until: now() + C.SPIN_MS, seq: (S.spin && S.spin.seq || 0) + 1 };
      setPhase('spin');
      setTimer('spin', C.SPIN_MS);
      sfx('tap');
      return true;
    }

    // Tell the running game that someone left or sat out, so "everyone has answered" can be re-checked.
    // Not for the leader: their drop pauses the game and waits for them (Wait / Skip / Lead later).
    function notifyPlayers(pid) {
      if (S.phase !== 'game' || !S.game || pid === S.game.leader) return;
      var def = PDR.getGame(S.game.id);
      if (def && typeof def.onPlayers === 'function') safeGame(function (api) { def.onPlayers(api); });
    }

    function pickNextGame() {
      var n = S.night;
      var elig = eligibleGames().map(function (d) { return d.id; });
      if (!elig.length) return null;
      var bag = n.bag.filter(function (id) { return elig.indexOf(id) >= 0; });
      if (!bag.length) {
        bag = shuffle(elig);
        if (bag.length > 1 && bag[0] === n.lastGameId) { var t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t; }
      }
      var id = bag.shift();
      n.bag = bag;
      return id;
    }
    function chooseGame(id) {
      var n = S.night;
      var elig = eligibleGames().map(function (d) { return d.id; });
      if (elig.indexOf(id) < 0) return false;
      var bag = n.bag.filter(function (x) { return elig.indexOf(x) >= 0; });
      if (!bag.length) bag = shuffle(elig);
      bag = bag.filter(function (x) { return x !== id; });
      n.bag = bag;
      return true;
    }

    function enterRules(id) {
      var n = S.night;
      n.current = id;
      var repeat = !!n.played[id];
      S.rulesInfo = { game: id, short: repeat };
      setPhase('rules');
      setTimer('rules', repeat ? C.RULES_REPEAT_MS : C.RULES_MS);
      sfx('reveal');
    }

    function startGame() {
      var n = S.night;
      var def = PDR.getGame(n.current);
      if (!def) { n.current = null; beginTurn(); return; }
      n.turnStart = copy(n.scores);
      n.played[def.id] = (n.played[def.id] || 0) + 1;
      var L = player(n.turnOrder[n.turn]);
      S.game = {
        id: def.id, g: {}, timers: {}, points: {},
        leader: L.id,
        players: participants().filter(function (p) { return !p.sitting; }).map(function (p) { return p.id; }),
        started: now()
      };
      if (S.game.players.indexOf(L.id) < 0) S.game.players.unshift(L.id);
      setPhase('game');
      safeGame(function (api) { def.start(api); });
    }

    function endGame(reason, summary) {
      var G = S.game, n = S.night;
      if (!G) return;
      var def = PDR.getGame(G.id);
      summary = summary && typeof summary === 'object' ? summary : {};
      var skipped = reason !== 'finish';
      // Result text may be a plain string or {en, zh}: each screen shows the side for its own language.
      var txt = function (x) {
        if (x && typeof x === 'object') return { en: String(x.en == null ? '' : x.en), zh: String(x.zh == null ? '' : x.zh) };
        return String(x == null ? '' : x);
      };
      n.lastResult = {
        game: G.id,
        title: summary.title ? txt(summary.title) : (skipped ? { en: 'Game skipped', zh: '游戏跳过了' } : ((def && def.name && txt(def.name)) || { en: 'Round over', zh: '这轮结束' })),
        lines: (Array.isArray(summary.lines) ? summary.lines : []).map(function (l) {
          if (!l || typeof l !== 'object') return { text: txt(l), pts: '' };
          if (l.en != null || l.zh != null) return { text: txt(l), pts: '' };
          return { text: txt(l.text), pts: l.pts == null ? '' : txt(l.pts) };
        }),
        points: copy(G.points), skipped: skipped, leader: G.leader, hideNames: !!(def && def.hidePointNames)
      };
      if (reason === 'error') n.lastResult.title = { en: 'Oops — that game tripped', zh: '哎呀，游戏出错了' };
      n.history.push({ turn: n.turn, leader: G.leader, game: G.id, points: copy(G.points), skipped: skipped });
      n.lastGameId = G.id;
      n.current = null; n.turnStart = null;
      S.game = null;
      n.turn++;
      setPhase('results');
      setTimer('auto', C.AUTO_MS);
      if (!skipped) sfx('end');
    }

    function skipTurnNoGame(L) {
      var n = S.night;
      if (n.current && n.bag.indexOf(n.current) < 0) n.bag.unshift(n.current);
      n.lastResult = { game: null, title: (L ? { en: L.name + '\'s turn was skipped', zh: L.name + '的回合跳过了' } : { en: 'Turn skipped', zh: '回合跳过了' }), lines: [], points: {}, skipped: true, leader: L ? L.id : null };
      n.history.push({ turn: n.turn, leader: L ? L.id : null, game: null, points: {}, skipped: true });
      n.current = null;
      S.game = null; S.spin = null; S.rulesInfo = null;
      n.turn++;
      setPhase('results');
      setTimer('auto', C.AUTO_MS);
    }

    function leadLater() {
      var n = S.night;
      if (S.game) { // undo this turn's points and put the game back in the bag
        n.scores = copy(n.turnStart || n.scores);
        if (n.bag.indexOf(S.game.id) < 0) n.bag.unshift(S.game.id);
        if (n.played[S.game.id]) n.played[S.game.id]--;
        S.game = null;
      } else if (n.current && n.bag.indexOf(n.current) < 0) n.bag.unshift(n.current);
      n.current = null; n.turnStart = null;
      var id = n.turnOrder.splice(n.turn, 1)[0];
      n.turnOrder.push(id);
      beginTurn();
    }

    function nextAfterTurn() {
      var n = S.night, T = n.turnOrder.length;
      if (!n.reflectDone && n.turn >= n.reflectAt && n.turn < T) return enterReflect();
      if (n.turn >= T) { if (!n.reflectDone) return enterReflect(); return enterWish(); }
      return beginTurn();
    }

    function enterReflect() {
      admitPending();
      var list = (PD.data && Array.isArray(PD.data.reflect) && PD.data.reflect.length) ? PD.data.reflect
        : [{ en: 'What made you smile the most this year?', zh: '今年什么让你最开心？', py: 'Jīnnián shénme ràng nǐ zuì kāixīn?' }];
      var pick = (PD.draw ? PD.draw(list, 'reflect', 1)[0] : list[0]) || list[0];
      S.night.reflect = { prompt: { en: pick.en, zh: pick.zh || '', py: pick.py || '' }, shared: {} };
      setPhase('reflect');
      setTimer('reflect', C.REFLECT_MS);
      sfx('reveal');
    }
    function finishReflect() {
      var n = S.night, pts = {}, names = [];
      Object.keys(n.reflect.shared).forEach(function (id) {
        var p = player(id);
        if (n.reflect.shared[id] && p && !p.watcher && !p.pending) {
          n.scores[id] = (+n.scores[id] || 0) + 1; pts[id] = 1; names.push(p.name);
        }
      });
      n.history.push({ turn: n.turn, game: 'reflect', points: pts });
      n.lastResult = { game: 'reflect', title: { en: 'New Year reflection', zh: '新年回顾' }, lines: names.length ? [{ text: { en: names.join(', ') + ' shared', zh: names.join('、') + '分享了' }, pts: { en: '+1 each', zh: '各+1' } }] : [{ text: { en: 'Nobody ticked "I shared" this time.', zh: '这次没人点“我分享了”。' }, pts: '' }], points: pts, skipped: false };
      n.reflectDone = true;
      sfx('good');
      setPhase('board');
      setTimer('auto', C.AUTO_MS);
    }

    function enterWish() {
      admitPending();
      S.night.wishes = []; S.night.wished = {};
      setPhase('wish');
      setTimer('wish', C.WISH_MS);
      sfx('reveal');
    }
    function wishCheck() {
      var act = activePlayers();
      if (act.length && act.every(function (p) { return S.night.wished[p.id]; })) enterReveal();
    }
    function enterReveal() {
      S.night.wishes = shuffle(S.night.wishes);
      S.night.revealIdx = 0;
      setPhase('reveal');
      setTimer('auto', C.REVEAL_STEP_MS);
      sfx('drum');
    }
    function revealStep() {
      var N = participants().length;
      if (S.night.revealIdx < N - 1) {
        S.night.revealIdx++;
        sfx('reveal');
        setTimer('auto', C.REVEAL_STEP_MS);
        dirty = true;
      } else {
        setPhase('winner');
        setTimer('auto', C.WINNER_MS);
        sfx('reveal');
      }
    }

    function endNightNow() {
      if (S.game) endGame('skip', null);
      enterWish();
    }

    // ---------- pause ----------
    function evalPause() {
      if (!S.night) { if (S.pause) S.pause = null; return; }
      var L = player(leaderId());
      var needLeader = !!L && !L.connected;
      var few = ['lobby', 'wall', 'ended', 'winner', 'reveal'].indexOf(S.phase) < 0 && activePlayers().length < C.MIN_P;
      var reason = needLeader ? 'leader' : few ? 'few' : null;
      if (reason && !S.pause) { S.pause = { reason: reason, at: now(), since: now(), choices: false }; dirty = true; }
      else if (!reason && S.pause) { shiftTimers(now() - S.pause.at); S.pause = null; dirty = true; }
      else if (reason && S.pause.reason !== reason) { S.pause.reason = reason; S.pause.since = now(); S.pause.choices = false; dirty = true; }
    }

    // ---------- game api ----------
    function makeApi() {
      var G = S.game;
      var def = PDR.getGame(G.id);
      function nm(id) { var p = player(id); return p ? p.name : '?'; }
      var api = {
        id: G.id,
        def: def,
        g: G.g,
        leader: { id: G.leader, name: nm(G.leader) },
        players: G.players.map(function (id) { return { id: id, name: nm(id) }; }),
        others: G.players.filter(function (id) { return id !== G.leader; }).map(function (id) { return { id: id, name: nm(id) }; }),
        settings: copy(S.settings),
        now: now,
        secs: function (base) { return Math.round(base * (S.settings.timers === 'extended' ? 1.5 : 1)); },
        setTimer: function (name, ms) { G.timers[name] = now() + ms; return G.timers[name]; },
        clearTimer: function (name) { delete G.timers[name]; },
        timerEnd: function (name) { return G.timers[name] || null; },
        vipId: function () { return vipId(); },
        isVip: function (pid) { return !!pid && vipId() === pid; },
        inGame: function (pid) { return G.players.indexOf(pid) >= 0; },
        isActive: function (pid) { var p = player(pid); return !!p && p.connected && !p.sitting && G.players.indexOf(pid) >= 0; },
        activeIds: function () { return G.players.filter(function (id) { var p = player(id); return p && p.connected && !p.sitting; }); },
        player: function (pid) { var p = player(pid); return p ? { id: p.id, name: p.name, outfit: p.outfit, acc: p.acc || 'none', style: p.style || '', fig: p.fig || '' } : null; },
        name: nm,
        draw: function (list, key, n) { return PD.draw ? PD.draw(list, key, n) : (list || []).slice(0, n || 1); },
        decks: PDR.allDecks ? PDR.allDecks() : [],
        data: PD.data || {},
        award: function (pid, pts) {
          pts = Number(pts);
          if (!pts || !isFinite(pts) || G.players.indexOf(pid) < 0 || S.game !== G) return;
          S.night.scores[pid] = (+S.night.scores[pid] || 0) + pts;
          G.points[pid] = (G.points[pid] || 0) + pts;
          dirty = true;
        },
        points: function () { return copy(G.points); },
        sfx: function (name) { if (S.game === G) sfx(name); },
        finish: function (summary) { if (S.game === G) endGame('finish', summary); },
        update: function () { dirty = true; }
      };
      return api;
    }
    function safeGame(fn) {
      if (!S.game) return;
      var G = S.game;
      try { fn(makeApi()); }
      catch (e) {
        try { console.warn('room game error', G.id, e); } catch (e2) { /* ignore */ }
        if (S.game === G) endGame('error', { title: { en: 'Oops — that game tripped', zh: '哎呀，游戏出错了' }, lines: [{ text: { en: 'Points so far are kept.', zh: '已得的分保留。' } }] });
      }
      dirty = true;
    }

    // ---------- connections ----------
    var tickId = clock.setInterval(tick, C.TICK_MS);

    function attach(conn) {
      var rec = { conn: conn, pid: null, last: '', lastSeen: now() };
      conns[conn.id] = rec;
      dirty = true; // the TV shows phones that are still setting up (lobby "getting ready" tiles)
      conn.onMessage(function (m) {
        if (destroyed) return;
        rec.lastSeen = now();
        try { handle(rec, m); } catch (e) { try { console.warn('room handle', e); } catch (e2) { /* ignore */ } }
        if (dirty) flush();
      });
      conn.onClose(function () {
        if (conns[conn.id] !== rec) return;
        delete conns[conn.id];
        if (rec.pid) markGone(rec.pid, rec); else dirty = true;
        if (dirty) flush();
      });
      if (dirty) flush();
    }

    function joiningCount() { // phones connected but not joined yet (filling in name / look)
      var c = 0;
      for (var k in conns) if (!conns[k].pid) c++;
      return c;
    }

    function connFor(pid) {
      for (var k in conns) if (conns[k].pid === pid) return conns[k];
      return null;
    }
    function markGone(pid, rec) {
      var p = player(pid);
      if (!p) return;
      var other = connFor(pid);
      if (other && other !== rec) return; // still connected on another conn
      if (p.connected) { p.connected = false; p.discAt = now(); dirty = true; notifyPlayers(pid); }
    }
    function send(rec, obj) { try { rec.conn.send(obj); } catch (e) { /* ignore */ } }

    function bind(rec, p, isNew) {
      var old = connFor(p.id);
      if (old && old !== rec) { old.pid = null; send(old, { t: 'replaced' }); try { old.conn.close(); } catch (e) { /* ignore */ } }
      rec.pid = p.id; rec.last = '';
      p.connected = true; p.discAt = 0; p.lastSeen = now();
      if (!p.token || isNew === 'claim') p.token = randId('t', 18);
      send(rec, { t: 'welcome', id: p.id, token: p.token, code: S.code, name: p.name, outfit: p.outfit, acc: p.acc || 'none', style: p.style || '', fig: p.fig || '' });
      Object.keys(photos).forEach(function (id) { send(rec, { t: 'avatar', id: id, data: photos[id] }); });
      dirty = true;
    }

    function disconnectedChoices() {
      return S.players.filter(function (p) { return !p.connected; }).map(pub);
    }

    function handle(rec, m) {
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      if (m.t === 'ping') { send(rec, { t: 'pong', now: now() }); return; }
      // Each phone picks its own screen language (EN or 中文). It only changes how this phone's view is worded.
      if (m.lang === 'en' || m.lang === 'zh') {
        var langChanged = rec.lang !== m.lang;
        rec.lang = m.lang;
        if (m.t === 'lang') { if (langChanged && rec.pid) { rec.last = null; dirty = true; flush(); } return; }
      } else if (m.t === 'lang') return;
      if (S.phase === 'ended') { send(rec, { t: 'ended' }); return; }
      if (m.t === 'hello') {
        var p = null;
        if (typeof m.token === 'string') for (var i = 0; i < S.players.length; i++) if (S.players[i].token === m.token) p = S.players[i];
        if (p) { bind(rec, p); return; }
        send(rec, { t: 'who', code: S.code, phase: S.phase, rejoin: disconnectedChoices(), started: !!S.night });
        return;
      }
      if (m.t === 'join') return doJoin(rec, m);
      if (m.t === 'claim') {
        var c = player(String(m.id || ''));
        if (!c || c.connected) { send(rec, { t: 'err', code: 'taken', rejoin: disconnectedChoices() }); return; }
        bind(rec, c, 'claim');
        return;
      }
      var me = rec.pid ? player(rec.pid) : null;
      if (!me) { send(rec, { t: 'who', code: S.code, phase: S.phase, rejoin: disconnectedChoices(), started: !!S.night }); return; }
      me.lastSeen = now();
      if (m.t === 'photo') {
        var d = m.data;
        if (d === null) { delete photos[me.id]; broadcastAvatar(me.id, null); return; }
        if (typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d) && d.length <= C.PHOTO_MAX) {
          photos[me.id] = d; broadcastAvatar(me.id, d);
        }
        return;
      }
      if (m.t === 'profile') {
        if (m.outfit && OUTFITS.indexOf(m.outfit) >= 0) { me.outfit = m.outfit; dirty = true; }
        if (m.acc && ACCS.indexOf(m.acc) >= 0) { me.acc = m.acc; dirty = true; }
        if (figOk(m.fig)) { me.fig = m.fig; me.style = FIG_STYLES.indexOf(m.style) >= 0 ? m.style : m.fig.split('-')[0]; dirty = true; }
        if (m.name != null && S.phase === 'lobby') {
          var nn = tidyName(m.name);
          var bad = nameProblem(nn, me.id);
          if (bad) send(rec, { t: 'err', code: bad, name: nn }); else { me.name = nn; dirty = true; }
        }
        return;
      }
      // Game text a phone's own action makes (e.g. "Need an idea?") follows that phone's language.
      if (m.t === 'act') { var actA = String(m.a || ''), actV = m.v == null ? '' : m.v; if (PD.withLang && rec.lang) PD.withLang(rec.lang, function () { act(me.id, actA, actV); }); else act(me.id, actA, actV); return; }
    }

    function broadcastAvatar(id, data) {
      for (var k in conns) if (conns[k].pid) send(conns[k], { t: 'avatar', id: id, data: data });
      try { if (opts.onAvatar) opts.onAvatar(id, data); } catch (e) { /* ignore */ }
    }

    function nameProblem(name, selfId) {
      if (!name) return 'name';
      if (!cleanText(name)) return 'word';
      var low = name.toLowerCase();
      for (var i = 0; i < S.players.length; i++) {
        if (S.players[i].id !== selfId && S.players[i].name.toLowerCase() === low) return 'dup';
      }
      return '';
    }

    function doJoin(rec, m) {
      if (rec.pid && player(rec.pid)) { bind(rec, player(rec.pid)); return; }
      var name = tidyName(m.name);
      var bad = nameProblem(name);
      if (bad) { send(rec, { t: 'err', code: bad, name: name, rejoin: disconnectedChoices() }); return; }
      var seats = S.players.filter(function (p) { return !p.watcher; }).length;
      var p = {
        id: randId('p', 7), name: name,
        outfit: OUTFITS.indexOf(m.outfit) >= 0 ? m.outfit : OUTFITS[S.players.length % OUTFITS.length],
        acc: ACCS.indexOf(m.acc) >= 0 ? m.acc : 'none',
        style: figOk(m.fig) ? (FIG_STYLES.indexOf(m.style) >= 0 ? m.style : m.fig.split('-')[0]) : '',
        fig: figOk(m.fig) ? m.fig : '',
        token: '', joined: now(), connected: false, discAt: 0, lastSeen: now(),
        sitting: false, watcher: false, pending: false
      };
      if (S.settings.locked || seats >= C.MAX_P) p.watcher = true;
      else if (S.phase !== 'lobby') p.pending = true;
      S.players.push(p);
      if (!p.watcher) S.order.push(p.id);
      bind(rec, p, true);
      if (!p.watcher && S.phase === 'lobby') sfx('good');
    }

    // ---------- actions ----------
    var VIP_ACTS = { start: 1, move: 1, remove: 1, sit: 1, set: 1, skipgame: 1, endnight: 1, skipintro: 1, startnow: 1, reflectdone: 1, vshare: 1, floatnow: 1, again: 1, lobby: 1, end: 1, lwait: 1, lskip: 1, llater: 1 };

    function act(pid, a, v) {
      if (destroyed) return;
      var isHost = pid === HOST;
      var me = isHost ? null : player(pid);
      if (!isHost && (!me || me.watcher)) return;
      var vip = isHost || vipId() === pid;
      var L = leaderId();
      var isLeader = !!L && L === pid;
      var n = S.night;

      if (a.indexOf('g:') === 0) {
        if (S.phase !== 'game' || !S.game || isHost) return;
        var def = PDR.getGame(S.game.id);
        var ga = a.slice(2);
        safeGame(function (api) { def.act(api, pid, ga, v); });
        return;
      }
      if (VIP_ACTS[a] && !vip) return;

      switch (a) {
        // ---- lobby ----
        case 'start':
          if (S.phase !== 'lobby') return;
          if (participants().filter(function (p) { return p.connected; }).length < C.MIN_P) return;
          startNight(true);
          return;
        case 'move': {
          var parts = String(v).split(':'), i = S.order.indexOf(parts[0]);
          if (i < 0) return;
          var j = parts[1] === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= S.order.length) return;
          var t = S.order[i]; S.order[i] = S.order[j]; S.order[j] = t;
          dirty = true; return;
        }
        case 'remove': {
          if (S.phase !== 'lobby') return;
          var rp = player(String(v));
          if (!rp) return;
          var rc = connFor(rp.id);
          if (rc) { send(rc, { t: 'removed' }); rc.pid = null; }
          S.players = S.players.filter(function (p) { return p.id !== rp.id; });
          S.order = S.order.filter(function (id) { return id !== rp.id; });
          if (photos[rp.id]) { delete photos[rp.id]; broadcastAvatar(rp.id, null); }
          dirty = true; return;
        }
        case 'sit': {
          var sp = player(String(v));
          if (!sp || sp.watcher) return;
          if (!sp.sitting && S.night && activePlayers().length <= C.MIN_P && sp.connected) return; // keep at least 3 playing
          sp.sitting = !sp.sitting;
          dirty = true;
          if (sp.sitting) notifyPlayers(sp.id);
          return;
        }
        case 'set': {
          var kv = String(v).split(':'), st = S.settings;
          if (kv[0] === 'laps' && S.phase === 'lobby') st.laps = kv[1] === '2' ? 2 : 1;
          else if (kv[0] === 'timers') st.timers = kv[1] === 'extended' ? 'extended' : 'normal';
          else if (kv[0] === 'fh') st.foreheadSecs = kv[1] === '90' ? 90 : 60;
          else if (kv[0] === 'lock') st.locked = kv[1] === 'on';
          else if (kv[0] === 'sound') st.sound = kv[1] !== 'off';
          dirty = true; return;
        }
        // ---- turn ----
        case 'skipintro':
          if (S.phase === 'intro') beginTurn();
          return;
        case 'spin':
          if (S.phase !== 'turn' || !(isLeader || vip)) return;
          doSpin();
          return;
        case 'browse': // the leader is reading the Choose list: don't spin out from under them
          if (S.phase !== 'turn' || !isLeader || S.pause || !S.timers.turn) return;
          if (S.timers.turn < now() + C.BROWSE_MS) { S.timers.turn = now() + C.BROWSE_MS; dirty = true; }
          return;
        case 'choose': // the leader, the VIP, or a tap on the TV can pick (Dec 31: "I want to be able to pick the game")
          if (S.phase !== 'turn' || !(isLeader || vip)) return;
          if (!chooseGame(String(v))) return;
          enterRules(String(v));
          return;
        case 'ready':
          if (S.phase === 'rules' && isLeader) startGame();
          return;
        case 'startnow':
          if (S.phase === 'rules') startGame();
          return;
        case 'skipgame':
          if (S.phase === 'game') endGame('skip', null);
          else if (['turn', 'spin', 'rules'].indexOf(S.phase) >= 0) skipTurnNoGame(player(L));
          return;
        case 'next':
          if (!(vip || isLeader || (n && n.lastResult && n.lastResult.leader === pid))) return;
          if (S.phase === 'results') { setPhase('board'); setTimer('auto', C.AUTO_MS); return; }
          if (S.phase === 'board') { nextAfterTurn(); return; }
          if (!vip) return;
          if (S.phase === 'intro') { beginTurn(); return; }
          if (S.phase === 'rules') { startGame(); return; }
          if (S.phase === 'reveal') { revealStep(); return; }
          if (S.phase === 'winner') { setPhase('wall'); return; }
          return;
        // ---- leader dropped ----
        case 'lwait':
          if (S.pause && S.pause.reason === 'leader') { S.pause.since = now(); S.pause.choices = false; dirty = true; }
          return;
        case 'lskip':
          if (!S.pause || S.pause.reason !== 'leader') return;
          if (S.phase === 'game') endGame('skip', null); else skipTurnNoGame(player(L));
          return;
        case 'llater':
          if (!S.pause || S.pause.reason !== 'leader') return;
          leadLater();
          return;
        case 'endnight':
          if (S.night && ['lobby', 'wish', 'reveal', 'winner', 'wall', 'ended'].indexOf(S.phase) < 0) endNightNow();
          return;
        // ---- reflection ----
        case 'shared':
          if (S.phase !== 'reflect' || !me) return;
          n.reflect.shared[pid] = v === 'off' ? false : (v === 'on' ? true : !n.reflect.shared[pid]);
          dirty = true; return;
        case 'vshare':
          if (S.phase !== 'reflect' || !player(String(v))) return;
          n.reflect.shared[String(v)] = !n.reflect.shared[String(v)];
          dirty = true; return;
        case 'reflectdone':
          if (S.phase === 'reflect') finishReflect();
          return;
        // ---- wishes ----
        case 'wish': {
          if (S.phase !== 'wish' || !me || me.pending || n.wished[pid]) return;
          var text = String(v || '').replace(/\s+/g, ' ').trim();
          text = (Array.from ? Array.from(text) : text.split('')).slice(0, C.WISH_MAX).join('');
          if (text && !cleanText(text)) { var wr = connFor(pid); if (wr) send(wr, { t: 'err', code: 'word' }); return; }
          if (text) n.wishes.push(text);
          n.wished[pid] = text ? 'wish' : 'skip';
          if (text) sfx('good');
          dirty = true;
          wishCheck();
          return;
        }
        case 'floatnow':
          if (S.phase === 'wish') enterReveal();
          return;
        // ---- end of night ----
        case 'again':
          if (S.phase === 'wall' || S.phase === 'winner') startNight(false);
          return;
        case 'lobby':
          if (S.phase === 'wall' || S.phase === 'winner') { admitPending(true); S.night = null; S.game = null; setPhase('lobby'); }
          return;
        case 'end':
          if (S.phase === 'wall' || S.phase === 'winner' || S.phase === 'lobby') {
            setPhase('ended');
            for (var k in conns) send(conns[k], { t: 'ended' });
          }
          return;
      }
    }

    // ---------- ticker ----------
    function tick() {
      if (destroyed) return;
      var t = now();
      // heartbeat: a phone that has gone quiet is treated as disconnected
      Object.keys(conns).forEach(function (k) {
        var rec = conns[k];
        if (t - rec.lastSeen > C.HEARTBEAT_MS) {
          delete conns[k];
          if (rec.pid) markGone(rec.pid, rec);
          try { rec.conn.close(); } catch (e) { /* ignore */ }
          dirty = true;
        }
      });
      // players away for a long time stop holding up the night
      S.players.forEach(function (p) {
        var away = isAway(p);
        if (away !== !!p.away) { p.away = away; dirty = true; }
      });
      if (S.welcome && S.welcome.until < t) { S.welcome = null; dirty = true; }
      evalPause();
      if (S.pause) {
        if (S.pause.reason === 'leader' && !S.pause.choices && t - S.pause.since >= C.LEADER_WAIT_MS) { S.pause.choices = true; dirty = true; }
      } else {
        // shell timers
        Object.keys(S.timers).forEach(function (name) {
          if (S.timers[name] == null || S.timers[name] > t) return;
          delete S.timers[name];
          shellTimer(name);
        });
        // game timers
        if (S.game) {
          var G = S.game;
          Object.keys(G.timers).forEach(function (name) {
            if (S.game !== G || G.timers[name] == null || G.timers[name] > t) return;
            delete G.timers[name];
            var def = PDR.getGame(G.id);
            if (def && def.onTimer) safeGame(function (api) { def.onTimer(api, name); });
          });
        }
      }
      if (dirty) flush();
    }

    function shellTimer(name) {
      dirty = true;
      if (name === 'intro' && S.phase === 'intro') return beginTurn();
      if (name === 'spin' && S.phase === 'spin') return enterRules(S.spin.game);
      if (name === 'turn' && S.phase === 'turn') { if (!doSpin()) setTimer('turn', C.TURN_MS); return; }
      if (name === 'reflect' && S.phase === 'reflect') return finishReflect();
      if (name === 'rules' && S.phase === 'rules') return startGame();
      if (name === 'wish' && S.phase === 'wish') return enterReveal();
      if (name === 'auto') {
        if (S.phase === 'results') { setPhase('board'); setTimer('auto', C.AUTO_MS); return; }
        if (S.phase === 'board') return nextAfterTurn();
        if (S.phase === 'reveal') return revealStep();
        if (S.phase === 'winner') return setPhase('wall');
      }
    }

    // ---------- views ----------
    // A game with hidePointNames (Most likely: points go to whoever voted with the crowd) never shows who got its
    // points on the shared screen or other phones: only how many people scored. Each phone still gets its own +N.
    function hiddenSummary(points) {
      var ids = Object.keys(points || {}).filter(function (id) { return +points[id]; });
      var total = 0;
      ids.forEach(function (id) { total += +points[id]; });
      return { people: ids.length, total: total };
    }
    function publicPoints(points, hide) { return hide ? {} : copy(points || {}); }

    function publicPlayers() {
      var sorted = S.night ? sortedScores() : [];
      // While a hidePointNames game is on screen, the public totals stay at their start-of-game values, so the header
      // strip can't show who just got +1. They update on the results screen (owner: totals are fine there).
      var def = S.phase === 'game' && S.game ? PDR.getGame(S.game.id) : null;
      var held = def && def.hidePointNames && S.night && S.night.turnStart ? S.night.turnStart : null;
      var shown = function (id) { return held && id in held ? +held[id] || 0 : score(id); };
      if (held) sorted = sorted.map(function (x) { return { p: x.p, i: x.i, s: shown(x.p.id) }; });
      return S.order.concat(S.players.filter(function (p) { return p.watcher; }).map(function (p) { return p.id; }))
        .map(player).filter(Boolean).map(function (p) {
          return {
            id: p.id, name: p.name, outfit: p.outfit, acc: p.acc || 'none', style: p.style || '', fig: p.fig || '',
            connected: !!p.connected, away: !!p.away, sitting: !!p.sitting, watcher: !!p.watcher, pending: !!p.pending,
            score: shown(p.id), rank: S.night && !p.watcher && !p.pending ? rankOf(sorted, shown(p.id)) : null
          };
        });
    }
    function baseView() {
      var n = S.night;
      var L = player(leaderId());
      var lr = n && n.lastResult;
      return {
        code: S.code, phase: S.phase, rev: S.rev, nightNo: S.nightNo || 0,
        players: publicPlayers(),
        vip: vipId(),
        leader: pub(L),
        turn: n ? Math.min(n.turn + (['turn', 'spin', 'rules', 'game'].indexOf(S.phase) >= 0 ? 1 : 0), n.turnOrder.length) : 0,
        turns: n ? n.turnOrder.length : 0,
        settings: copy(S.settings),
        pause: S.pause ? { reason: S.pause.reason, choices: !!S.pause.choices, since: S.pause.since, name: L ? L.name : '' } : null,
        frozenAt: S.pause ? S.pause.at : null,
        timers: copy(S.timers),
        welcome: S.welcome ? S.welcome.names : null,
        minP: C.MIN_P, maxP: C.MAX_P,
        lastResult: lr ? {
          game: lr.game, title: lr.title, lines: lr.lines, points: publicPoints(lr.points, lr.hideNames), skipped: lr.skipped, leader: lr.leader || null,
          hidden: lr.hideNames ? hiddenSummary(lr.points) : null
        } : null
      };
    }

    function hostView() {
      var v = baseView();
      var n = S.night;
      v.sfx = copy(S.sfx);
      v.games = PDR.games.map(gameMeta);
      v.joining = S.phase === 'lobby' ? joiningCount() : 0;
      v.eligible = eligibleGames().map(function (d) { return d.id; });
      if (S.phase === 'spin' && S.spin) v.spin = copy(S.spin);
      if (S.phase === 'rules' && S.rulesInfo) v.rules = { game: gameMeta(PDR.getGame(S.rulesInfo.game)), short: S.rulesInfo.short };
      if (S.phase === 'reflect' && n && n.reflect) v.reflect = { prompt: n.reflect.prompt, shared: Object.keys(n.reflect.shared).filter(function (k) { return n.reflect.shared[k]; }) };
      if (S.phase === 'wish' && n) v.wish = { lit: n.wishes.length, done: Object.keys(n.wished).length, total: activePlayers().length };
      if (['reveal', 'winner', 'wall'].indexOf(S.phase) >= 0 && n) {
        var sorted = sortedScores();
        v.final = sorted.map(function (x) { return { id: x.p.id, name: x.p.name, outfit: x.p.outfit, acc: x.p.acc || 'none', style: x.p.style || '', fig: x.p.fig || '', score: x.s, rank: rankOf(sorted, x.s) }; });
        v.revealIdx = n.revealIdx;
      }
      if (S.phase === 'wall' && n) v.wishes = n.wishes.slice();
      if (S.phase === 'board' && n) v.next = boardNextLabel();
      if (S.phase === 'game' && S.game) {
        var def = PDR.getGame(S.game.id), api = makeApi(), gv = null;
        try { gv = def.hostView(api); } catch (e) { gv = { error: true }; }
        v.game = { meta: gameMeta(def), points: publicPoints(S.game.points, def.hidePointNames), hidden: def.hidePointNames ? hiddenSummary(S.game.points) : null, view: gv };
      }
      return v;
    }

    function boardNextLabel() {
      var n = S.night, T = n.turnOrder.length;
      if (!n.reflectDone && n.turn >= n.reflectAt) return { kind: 'reflect' };
      if (n.turn >= T) return { kind: 'wish' };
      var nl = player(n.turnOrder[n.turn]);
      return { kind: 'turn', name: nl ? nl.name : '' };
    }

    function phoneView(pid) {
      var p = player(pid);
      if (!p) return null;
      var v = baseView();
      var n = S.night;
      var sorted = n ? sortedScores() : [];
      var L = leaderId();
      var inNight = !!n && !p.watcher && !p.pending;
      v.me = {
        id: p.id, name: p.name, outfit: p.outfit, acc: p.acc || 'none', style: p.style || '', fig: p.fig || '', vip: vipId() === p.id, leader: L === p.id,
        watcher: !!p.watcher, pending: !!p.pending, sitting: !!p.sitting,
        score: score(p.id), rank: inNight ? rankOf(sorted, score(p.id)) : null
      };
      var buzz = '';
      if (S.phase === 'turn' && v.me.leader) {
        v.choose = eligibleGames().map(gameMeta);
        buzz = 'turn' + n.turn;
      } else if (S.phase === 'turn' && v.me.vip) {
        v.choose = eligibleGames().map(gameMeta);
      }
      if (S.phase === 'rules' && S.rulesInfo) {
        v.rules = { game: gameMeta(PDR.getGame(S.rulesInfo.game)) };
        if (v.me.leader) buzz = 'rules' + n.turn;
      }
      if (S.phase === 'results' && n && n.lastResult) v.myPts = +(n.lastResult.points[p.id] || 0);
      if (S.phase === 'board' && n) { v.myPts = +((n.lastResult && n.lastResult.points[p.id]) || 0); v.next = boardNextLabel(); }
      if (S.phase === 'reflect' && n && n.reflect) {
        v.reflect = { prompt: n.reflect.prompt, mine: !!n.reflect.shared[p.id] };
        if (v.me.vip) v.reflect.shared = Object.keys(n.reflect.shared).filter(function (k) { return n.reflect.shared[k]; });
        buzz = 'reflect' + S.nightNo;
      }
      if (S.phase === 'wish' && n) {
        v.wish = { done: n.wished[p.id] || '', lit: n.wishes.length, total: activePlayers().length };
        if (!n.wished[p.id] && !p.pending) buzz = 'wish' + S.nightNo;
      }
      if (['reveal', 'winner', 'wall'].indexOf(S.phase) >= 0 && n && inNight) {
        var idx = -1;
        sorted.forEach(function (x, i) { if (x.p.id === p.id) idx = i; });
        var N = sorted.length;
        var shown = S.phase === 'reveal' ? Math.min(n.revealIdx, N - 1) : N;
        v.mine = { revealed: idx >= N - shown, rank: rankOf(sorted, score(p.id)), score: score(p.id), king: rankOf(sorted, score(p.id)) === 1 && S.phase !== 'reveal' };
        if (S.phase === 'winner' && v.mine.king) buzz = 'king' + S.nightNo;
      }
      if (S.phase === 'game' && S.game) {
        var def = PDR.getGame(S.game.id);
        v.game = { meta: gameMeta(def), inGame: S.game.players.indexOf(p.id) >= 0 };
        if (v.game.inGame) {
          var gv = null;
          try { gv = def.phoneView(makeApi(), p.id); } catch (e) { gv = { error: true }; }
          v.game.view = gv;
          if (gv && gv.buzz) buzz = 'g' + n.turn + ':' + gv.buzz;
        }
      }
      if (v.me.vip) v.vipMenu = true;
      v.buzz = buzz;
      return v;
    }

    // ---------- broadcast ----------
    function flush() {
      if (destroyed) return;
      dirty = false;
      evalPause();
      dirty = false;
      S.rev++;
      S.savedAt = now();
      Object.keys(conns).forEach(function (k) {
        var rec = conns[k];
        if (!rec.pid) return;
        var v = PD.withLang ? PD.withLang(rec.lang || PD.lang, function () { return phoneView(rec.pid); }) : phoneView(rec.pid);
        if (!v) return;
        delete v.rev;
        var s = JSON.stringify(v);
        if (s === rec.last) return;
        rec.last = s;
        v.now = now();
        send(rec, { t: 'state', v: v });
      });
      if (opts.save) { try { opts.save(JSON.stringify(S)); } catch (e) { /* ignore */ } }
      changeFns.forEach(function (fn) { try { fn(); } catch (e) { try { console.warn(e); } catch (e2) { /* ignore */ } } });
    }

    var api = {
      code: function () { return S.code; },
      attach: attach,
      act: function (pid, a, v) { act(pid, a, v); if (dirty) flush(); },
      hostView: hostView,
      phoneView: phoneView,
      state: function () { return S; },
      photo: function (id) { return photos[id] || ''; },
      onChange: function (fn) { changeFns.push(fn); },
      flush: function () { dirty = true; flush(); },
      tick: tick,
      connCount: function () { return Object.keys(conns).length; },
      destroy: function () {
        destroyed = true;
        try { clock.clearInterval(tickId); } catch (e) { /* ignore */ }
        Object.keys(conns).forEach(function (k) { try { conns[k].conn.close(); } catch (e) { /* ignore */ } });
        conns = {};
      }
    };
    if (opts.onChange) changeFns.push(opts.onChange);
    return api;
  };
  PDR.HOST = HOST;
})(typeof window !== 'undefined' ? window : globalThis);
