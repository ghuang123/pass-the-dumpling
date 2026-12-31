/* Pass the Dumpling — game room: render helpers (R) and the shell screens for the host and the phones.
   Everything here is a pure function from a view object to an HTML string (no DOM), so node tests can
   render every screen. Buttons carry data-act (sent to the host as an action), data-local (phone-only UI
   state) or sit in a form with data-form (sends the form's [name=v] value). */
(function (root) {
  'use strict';
  var PDR = root.PDR = root.PDR || {};
  var PD = root.PD = root.PD || {};
  var esc = function (s) { return PD.esc ? PD.esc(s) : String(s == null ? '' : s); };
  var bi = function (item, size) { return PD.bi ? PD.bi(item, size) : esc(item && item.en); };

  var CROWN = '<svg class="r-crown" viewBox="0 0 64 44" aria-hidden="true"><path d="M4 40 L8 12 L22 26 L32 4 L42 26 L56 12 L60 40 Z" fill="#f5b301" stroke="#2a1410" stroke-width="3" stroke-linejoin="round"/><circle cx="8" cy="12" r="4" fill="#e23b2e"/><circle cx="32" cy="4" r="4" fill="#e23b2e"/><circle cx="56" cy="12" r="4" fill="#e23b2e"/></svg>';
  var LANTERN = '<svg class="r-lantern" viewBox="0 0 60 84" aria-hidden="true"><path d="M30 2v8" stroke="#2a1410" stroke-width="3"/><rect x="18" y="9" width="24" height="7" rx="3" fill="#f5b301" stroke="#2a1410" stroke-width="2.5"/><ellipse cx="30" cy="42" rx="25" ry="26" fill="#e23b2e" stroke="#2a1410" stroke-width="3"/><path d="M30 16v52M17 20q-8 22 0 44M43 20q8 22 0 44" stroke="#ffd75e" stroke-width="2.5" fill="none"/><rect x="18" y="66" width="24" height="7" rx="3" fill="#f5b301" stroke="#2a1410" stroke-width="2.5"/><path d="M30 73v9" stroke="#f5b301" stroke-width="3" stroke-linecap="round"/></svg>';

  function ruleLines(v) {
    if (!v) return [];
    if (!Array.isArray(v)) v = [v];
    return v.filter(Boolean).map(function (x) { return typeof x === 'string' ? { en: x, zh: '' } : { en: x.en || '', zh: x.zh || '' }; });
  }
  // Timer seconds in rules text follow tonight's settings. Room rule lines write {t:30} for "30 seconds
  // on Normal" (×1.5 on Extended, same rounding as api.secs) and {fh} for the Phone on forehead round.
  function ruleSecs(base, settings) {
    return Math.round(base * (settings && settings.timers === 'extended' ? 1.5 : 1));
  }
  function foreheadSecs(settings) {
    var s = settings && settings.foreheadSecs === 90 ? 90 : 60;
    return settings && settings.timers === 'extended' ? Math.max(90, s) : s;
  }
  function fillText(t, settings) {
    return String(t == null ? '' : t)
      .replace(/\{t:(\d+(?:\.\d+)?)\}/g, function (m, n) { return String(ruleSecs(+n, settings)); })
      .replace(/\{fh\}/g, function () { return String(foreheadSecs(settings)); });
  }
  function fillLines(v, settings) {
    if (!v) return v;
    var arr = Array.isArray(v) ? v : [v];
    return arr.filter(Boolean).map(function (x) {
      if (typeof x === 'string') return fillText(x, settings);
      var o = {}; Object.keys(x).forEach(function (k) { o[k] = typeof x[k] === 'string' ? fillText(x[k], settings) : x[k]; });
      return o;
    });
  }
  function rulesFor(id, settings) {
    var base = (PD.rules && PD.rules[id]) || {};
    var room = (PD.roomRules && PD.roomRules[id]) || {};
    var out = {};
    ['intro', 'steps', 'leader', 'others', 'dont', 'example', 'points', 'win', 'edge'].forEach(function (k) { out[k] = fillLines(room[k] || base[k], settings); });
    out.short = fillLines(room.short || base.points || base.steps, settings);
    var role = room.role || {};
    out.role = { leader: role.leader ? fillLines(role.leader, settings)[0] : null, others: role.others ? fillLines(role.others, settings)[0] : null };
    return out;
  }
  PDR.rulesFor = rulesFor;
  PDR.fillRuleText = fillText;
  PDR.foreheadSecs = foreheadSecs;

  // ---------------------------------------------------------------
  // R: per-render helper bag. opts: { ui, now(): server-corrected ms, side: 'host'|'phone', join: {url, qr} }
  PDR.makeR = function (view, opts) {
    opts = opts || {};
    var byId = {};
    (view.players || []).forEach(function (p) { byId[p.id] = p; });
    var meId = view.me ? view.me.id : null;
    function nowMs() { return opts.now ? opts.now() : Date.now(); }
    function secsLeft(endAt) {
      var ref = view.frozenAt || nowMs();
      return Math.max(0, Math.ceil((endAt - ref) / 1000));
    }
    var R = {
      view: view, ui: opts.ui || {}, side: opts.side || 'phone', join: opts.join || null, now: nowMs,
      esc: esc, bi: bi,
      me: function () { return meId; },
      player: function (id) { return byId[id] || null; },
      name: function (id) { var p = byId[id]; return p ? p.name : '?'; },
      leaderName: function () { return view.leader ? view.leader.name : ''; },
      av: function (idOrP, size, o) {
        var p = typeof idOrP === 'string' ? (byId[idOrP] || { id: idOrP, name: '?' }) : idOrP;
        if (!p) return '';
        if (PD.avatarHTML) return PD.avatarHTML({ id: p.id, name: p.name, outfit: p.outfit, acc: p.acc, style: p.style, fig: p.fig }, size || 's', o);
        return '<span class="av-fallback">' + esc((p.name || '?').charAt(0)) + '</span>';
      },
      timer: function (endAt, o) {
        o = o || {};
        if (!endAt) return '';
        var s = secsLeft(endAt);
        return '<span class="rtimer' + (o.big ? ' big' : '') + (s <= 5 ? ' low' : '') + '"' +
          (view.frozenAt ? ' data-frozen="1"' : ' data-end="' + endAt + '"') + (o.tick ? ' data-tick="1"' : '') +
          ' role="timer" aria-label="seconds left">' + s + '</span>';
      },
      // "Starts by itself" countdown for a step that will start without the leader (forehead / charades ready).
      // At o.warn seconds (default 10) the box flashes with "Starting soon!"; the tickers in hostscreen.js / phone.js
      // toggle the .warn class live, and it is also set here when a render lands inside the warning window.
      readyClock: function (endAt, o) {
        o = o || {};
        if (!endAt) return '';
        var w = o.warn || 10, s = secsLeft(endAt);
        return '<div class="ready-cd' + (o.big ? ' big' : '') + (s <= w && !view.frozenAt ? ' warn' : '') + '" data-warnbox="' + w + '">' +
          '<div class="rc-line">' + (o.label || 'Starts by itself in') + ' ' + R.timer(endAt, { tick: !!o.tick }) + ' · <span lang="zh-Hans">自动开始</span></div>' +
          '<div class="rc-warn" role="alert">Starting in a few seconds! Get ready! · <span lang="zh-Hans">马上开始，准备好！</span></div></div>';
      },
      countIn: function (endAt) {
        var s = Math.min(3, secsLeft(endAt)); // a 3-2-1 never shows 4, even with a little clock drift
        return '<span class="rcount" data-end="' + endAt + '" data-count="1"' + (view.frozenAt ? ' data-frozen="1"' : '') + '>' + (s > 0 ? s : 'Go!') + '</span>';
      },
      btn: function (label, act, v, cls, extra) {
        return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + esc(act) + '"' + (v != null && v !== '' ? ' data-v="' + esc(v) + '"' : '') + (extra || '') + '>' + label + '</button>';
      },
      gbtn: function (label, action, v, cls, extra) { return R.btn(label, 'g:' + action, v, cls, extra); },
      local: function (label, key, v, cls, extra) {
        return '<button type="button" class="btn ' + (cls || '') + '" data-local="' + esc(key) + '" data-v="' + esc(v == null ? '' : v) + '"' + (extra || '') + '>' + label + '</button>';
      },
      mascot: function (mood, cls) { return PD.mascot ? PD.mascot(mood || 'happy', cls || 'mascot') : ''; },
      crown: function () { return CROWN; },
      lantern: function () { return LANTERN; },
      lookUp: function (text) {
        return '<div class="lookup">' + R.mascot('thinking', 'mascot sm') + '<div class="lookup-t">Look up! 👀 <span lang="zh-Hans">看大屏幕</span></div>' +
          (text ? '<div class="lookup-s">' + text + '</div>' : '') + '</div>';
      },
      locked: function (title, sub) {
        return '<div class="locked"><div class="locked-t">' + title + '</div>' + (sub ? '<div class="locked-s">' + sub + '</div>' : '') + '</div>';
      },
      // Big name buttons. ids: player ids. action is a game action (sent as g:action).
      choiceGrid: function (ids, action, o) {
        o = o || {};
        return '<div class="choice-grid">' + (ids || []).map(function (id) {
          var mine = id === meId;
          return '<button type="button" class="choice" data-act="g:' + esc(action) + '" data-v="' + esc(id) + '">' + R.av(id, 's', { bob: false }) +
            '<span class="choice-n">' + esc(R.name(id)) + (mine ? ' <small>(you)</small>' : '') + '</span></button>';
        }).join('') + (o.none ? '<button type="button" class="choice none" data-act="g:' + esc(action) + '" data-v="none"><span class="choice-n">' + esc(o.none) + '</span></button>' : '') + '</div>';
      },
      deckGrid: function (decks, action) {
        return '<div class="deck-grid">' + (decks || []).map(function (d) {
          var st = PD.tileStyle ? PD.tileStyle(d.color || '#e23b2e') : '';
          return '<button type="button" class="deck" data-act="g:' + esc(action) + '" data-v="' + esc(d.id) + '" style="' + esc(st) + '">' +
            '<span class="deck-en">' + esc(d.name.en) + '</span>' + (d.name.zh ? '<span class="deck-zh" lang="zh-Hans">' + esc(d.name.zh) + '</span>' : '') +
            (d.name.py ? '<span class="deck-py">' + esc(d.name.py) + '</span>' : '') + (d.n ? '<span class="deck-n">' + d.n + ' words</span>' : '') + '</button>';
        }).join('') + '</div>';
      },
      wordList: function (list, buzzer) {
        var rows = (list || []).map(function (r) {
          return '<li class="' + (r.ok ? 'ok' : 'no') + '"><span class="mk">' + (r.ok ? '✓' : '✗') + '</span>' + esc(r.w ? r.w.en : '') +
            (r.w && r.w.zh ? ' <span class="zh" lang="zh-Hans">' + esc(r.w.zh) + '</span>' : '') + '</li>';
        });
        if (buzzer) rows.push('<li class="no buzz"><span class="mk">✗</span>' + esc(buzzer.en) + (buzzer.zh ? ' <span class="zh" lang="zh-Hans">' + esc(buzzer.zh) + '</span>' : '') + ' <small>(at the buzzer)</small></li>');
        return rows.length ? '<ul class="wlist">' + rows.join('') + '</ul>' : '<div class="muted center">No words this time.</div>';
      },
      // hidden = {people, total} for a game whose points must not name anyone (Most likely): one count chip, no names.
      ptsChips: function (points, hidden) {
        if (hidden) {
          if (!hidden.people) return '<div class="muted">No points this turn.</div>';
          var who = hidden.people + (hidden.people === 1 ? ' person' : ' people');
          return '<div class="pts-chips"><span class="pts-chip anon">' + (hidden.total === hidden.people ? '+1 each for ' + who + ' · ' + hidden.people + '人各+1'
            : '+' + hidden.total + ' for ' + who + ' · ' + hidden.people + '人共+' + hidden.total) + '</span></div>';
        }
        var ids = Object.keys(points || {}).filter(function (id) { return points[id]; });
        if (!ids.length) return '<div class="muted">No points this turn.</div>';
        ids.sort(function (a, b) { return points[b] - points[a]; });
        return '<div class="pts-chips">' + ids.map(function (id) {
          return '<span class="pts-chip">' + R.av(id, 's', { bob: false, mini: true }) + (points[id] > 0 ? '+' : '') + points[id] + ' ' + esc(R.name(id)) + '</span>';
        }).join('') + '</div>';
      },
      ruleList: function (lines, ordered) {
        if (!lines || !lines.length) return '';
        var tag = ordered ? 'ol' : 'ul';
        return '<' + tag + ' class="rlist">' + lines.map(function (l) {
          return '<li>' + (l.en ? '<div class="r-en">' + esc(l.en) + '</div>' : '') + (l.zh ? '<div class="r-zh" lang="zh-Hans">' + esc(l.zh) + '</div>' : '') + '</li>';
        }).join('') + '</' + tag + '>';
      }
    };
    return R;
  };

  function gameName(meta) { return meta ? esc(meta.name.en) + (meta.name.zh ? ' <span lang="zh-Hans">' + esc(meta.name.zh) + '</span>' : '') : ''; }

  // =================================================================
  // HOST SCREEN
  // =================================================================
  var H = {};

  H.header = function (v, R) {
    var j = R.join || {};
    var act = v.players.filter(function (p) { return !p.watcher; });
    return '<div class="hh' + (act.length > 8 && v.phase !== 'lobby' ? ' many' : '') + '">' +
      '<div class="hh-brand">' + R.mascot('happy', 'mascot xs') + '<div><div class="hh-title">Pass the Dumpling <span lang="zh-Hans">传饺子</span></div>' +
      (v.turns && ['lobby', 'ended'].indexOf(v.phase) < 0 ? '<div class="hh-sub">Turn ' + Math.max(1, v.turn) + ' of ' + v.turns + '</div>' : '<div class="hh-sub">Game room</div>') + '</div></div>' +
      (v.phase !== 'lobby' ? '<div class="hh-strip' + (act.length > 8 ? ' many' : '') + '">' + act.map(function (p) {
        return '<span class="hh-p' + (p.connected ? '' : ' off') + (p.sitting ? ' sit' : '') + (v.leader && v.leader.id === p.id ? ' lead' : '') + '" title="' + esc(p.name) + '">' +
          R.av(p, 's', { bob: false, mini: true }) + '<span class="hh-pn">' + esc(p.name) + '</span>' + (v.turns ? '<span class="hh-ps">' + p.score + '</span>' : '') + '</span>';
      }).join('') + '</div>' : '<div class="spacer"></div>') +
      (v.phase !== 'lobby' && v.phase !== 'ended' ? '<div class="hh-join">' + (j.qr || '') + '<div><div class="hh-code-l">Join · 加入</div><div class="hh-code">' + esc(v.code) + '</div>' + (j.short ? '<div class="hh-url">' + esc(j.short) + '</div>' : '') + '</div></div>' : '') +
      '<button type="button" class="fs-btn' + (v.phase === 'lobby' ? '' : ' compact') + '" data-local="fullscreen" data-v="1" aria-label="Full screen" title="Full screen"><span class="fs-ico">⛶</span><span class="fs-off"> Full screen</span><span class="fs-on"> Exit full screen</span></button>' +
      '<button type="button" class="gear" data-local="menu" data-v="1" aria-label="Host controls">⚙</button>' +
      '</div>';
  };

  H.lobby = function (v, R) {
    var j = R.join || {};
    var ps = v.players.filter(function (p) { return !p.watcher; });
    var watchers = v.players.filter(function (p) { return p.watcher; }).length;
    var connected = ps.filter(function (p) { return p.connected; }).length;
    var vip = R.player(v.vip);
    return '<div class="lobby">' +
      '<div class="lobby-join card">' +
      '<div class="lj-step">Scan with your phone camera · 用手机相机扫一扫</div>' +
      '<div class="lj-qr">' + (j.qrBig || '') + '</div>' +
      '<div class="lj-or">or open <b class="lj-url">' + esc(j.short || '') + '</b> and type the code</div>' +
      '<div class="lj-code" aria-label="Room code">' + esc(v.code).split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>' +
      '<div class="lj-help">Then type your name. No sign-in. · 然后输入名字，不用注册。 · <span class="py">ránhòu shūrù míngzi</span></div>' +
      '</div>' +
      '<div class="lobby-side">' +
      '<div class="ls-head"><div class="title">Who\'s here · 谁来了</div><div class="ls-count">' + ps.length + ' of ' + v.maxP + '</div></div>' +
      (ps.length ? '<div class="lobby-avs' + (ps.length > 8 ? ' many' : '') + '">' + ps.map(function (p, i) {
        return '<div class="lobby-av pop' + (p.connected ? '' : ' off') + '">' + R.av(p, 'm') + '<div class="la-n"><span class="seat">' + (i + 1) + '</span>' + esc(p.name) + '</div>' +
          (p.id === v.vip ? '<div class="badge vip">VIP</div>' : '') + (p.connected ? '' : '<div class="badge off">reconnecting…</div>') + '</div>';
      }).join('') + '</div>' : '<div class="lobby-empty">' + R.mascot('happy', 'mascot') + '<div>Waiting for the first phone…</div></div>') +
      (watchers ? '<div class="muted">+ ' + watchers + ' watching</div>' : '') +
      '<div class="ls-foot">' +
      (connected < v.minP ? '<div class="need">Need ' + v.minP + ' to start · 至少' + v.minP + '人</div>'
        : '<div class="need ok">' + (vip ? esc(vip.name) + ' (VIP): tap <b>Everybody\'s in!</b> on your phone' : 'Ready!') + '</div>' + R.btn('Everybody\'s in! 开始', 'start', '', 'primary')) +
      '<div class="muted">' + v.settings.laps + ' lap' + (v.settings.laps > 1 ? 's' : '') + ' · about ' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + ' min · timers ' + esc(v.settings.timers) + (v.settings.locked ? ' · room locked' : '') + '</div>' +
      '</div></div></div>';
  };

  H.intro = function (v, R) {
    var ov = (PD.roomRules && PD.roomRules.overview) || {};
    return '<div class="intro center-col">' + R.mascot('happy', 'mascot') +
      '<div class="h-title">Here\'s how tonight works · 今晚怎么玩</div>' +
      '<div class="card big-rules">' + R.ruleList(ruleLines(ov.steps), true) + '</div>' +
      '<div class="h-line">Starting in ' + R.timer(v.timers.intro) + ' ' + R.btn('Skip · 跳过', 'skipintro', '', 'ghost small') + '</div></div>';
  };

  H.turn = function (v, R) {
    var L = v.leader;
    return '<div class="turn center-col">' + (L ? R.av(L.id, 'l') : '') +
      '<div class="h-kicker">Turn ' + v.turn + ' of ' + v.turns + '</div>' +
      '<div class="h-title">' + esc(L ? L.name : '') + '\'s turn! <span lang="zh-Hans">轮到' + esc(L ? L.name : '') + '了</span></div>' +
      '<div class="h-line">' + esc(L ? L.name : '') + ': spin for a surprise or choose a game on your phone.</div>' +
      '<div class="h-line muted">Take your time. Stuck? ' + R.btn('Spin for them · 转', 'spin', '', 'ghost small') + '</div>' +
      '<div class="game-dots">' + v.games.filter(function (g) { return v.eligible.indexOf(g.id) >= 0; }).map(function (g) {
        return '<span style="' + esc(PD.tileStyle ? PD.tileStyle(g.color) : '') + '">' + esc(g.name.en) + '</span>';
      }).join('') + '</div></div>';
  };

  H.spin = function (v, R) {
    var games = v.games.filter(function (g) { return v.eligible.indexOf(g.id) >= 0; });
    if (!games.length) games = v.games;
    var target = null;
    v.games.forEach(function (g) { if (g.id === v.spin.game) target = g; });
    var seq = [];
    var reps = Math.max(4, Math.ceil(16 / Math.max(1, games.length)));
    for (var r = 0; r < reps; r++) for (var i = 0; i < games.length; i++) seq.push(games[(i + r + v.spin.seq) % games.length]);
    seq.push(target);
    var n = seq.length;
    return '<div class="spin center-col"><div class="h-title">Spinning… 转一转</div>' +
      '<div class="reel"><div class="reel-strip" style="--n:' + n + ';--dur:' + 2800 + 'ms">' + seq.map(function (g, k) {
        return '<div class="reel-tile' + (k === n - 1 ? ' win' : '') + '" style="' + esc(PD.tileStyle ? PD.tileStyle(g.color) : '') + '">' + bi(g.name, 'l') + '</div>';
      }).join('') + '</div><div class="reel-pointer"></div></div></div>';
  };

  // First time: two pages on the laptop (they flip by themselves 12 s before the start, so each gets ~12 s):
  // 1 = How it goes + Points, 2 = Not allowed + How to win + What if…  A phone-sized host shows both, stacked.
  // Repeat plays show the steps only.
  var RULES_FLIP_LEFT_MS = 12000;
  H.rules = function (v, R) {
    var meta = v.rules.game;
    if (!meta) return '';
    var rr = rulesFor(meta.id, v.settings);
    var short = v.rules.short;
    var end = v.timers.rules, flipAt = !short && end ? end - RULES_FLIP_LEFT_MS : 0;
    var flipped = flipAt && !v.frozenAt && (R.now ? R.now() : Date.now()) >= flipAt;
    var steps = '<section class="card rs steps"><div class="rs-h">How it goes · 怎么玩</div>' + R.ruleList(ruleLines(rr.steps), true) + '</section>';
    var page1 = '<div class="rh-page p1">' + steps +
      (short ? '' : '<section class="card rs points"><div class="rs-h">Points · 得分</div>' + R.ruleList(ruleLines(rr.points)) + '</section>') + '</div>';
    var page2 = short ? '' : '<div class="rh-page p2"><div class="rh-side">' +
      '<section class="card rs dont"><div class="rs-h">Not allowed · 不可以</div>' + R.ruleList(ruleLines(rr.dont).slice(0, 4)) + '</section>' +
      (rr.win ? '<section class="card rs win"><div class="rs-h">How to win · 怎么赢</div>' + R.ruleList(ruleLines(rr.win).slice(0, 2)) + '</section>' : '') +
      '</div>' +
      (rr.edge ? '<section class="card rs edge"><div class="rs-h">What if… · 如果……怎么办</div>' + R.ruleList(ruleLines(rr.edge).slice(0, 4)) + '</section>' : '') +
      '</div>';
    return '<div class="rules-host' + (short ? ' short' : ' paged') + (flipped ? ' flip' : '') + '"' + (flipAt ? ' data-flip-at="' + flipAt + '"' : '') + '>' +
      '<div class="rh-top"><div class="rh-swatch" style="background:' + esc(meta.color) + '"></div><div class="rh-name">' + bi(meta.name, 'xl') + '</div>' +
      (short ? '' : '<div class="rh-pages" aria-hidden="true"><b class="d1"></b><b class="d2"></b></div>') +
      '<div class="rh-lead">Leader: ' + esc(R.leaderName()) + ' · 主持人</div></div>' +
      (rr.intro && !short ? '<div class="rh-intro">' + R.ruleList(ruleLines(rr.intro).slice(0, 1)) + '</div>' : '') +
      page1 + page2 +
      '<div class="rh-foot">Starting in ' + R.timer(v.timers.rules, { tick: true }) + ' · ' + esc(R.leaderName()) + ' taps <b>I\'m ready</b> to start now ' + R.btn('Start now · 开始', 'startnow', '', 'primary small') + '</div>' +
      '</div>';
  };

  H.game = function (v, R) {
    var meta = v.game.meta, def = PDR.getGame(meta.id), body = '';
    if (v.game.view && v.game.view.error) body = '<div class="card">This game had a problem drawing. Points are safe.</div>';
    else { try { body = def.renderHost(v.game.view, R); } catch (e) { body = '<div class="card">This game had a problem drawing. Points are safe.</div>'; } }
    return '<div class="game-host"><div class="gh-top"><span class="gh-name" style="border-color:' + esc(meta.color) + '">' + gameName(meta) + '</span>' +
      '<span class="gh-lead">' + R.av(v.leader ? v.leader.id : '', 's', { bob: false, mini: true }) + esc(R.leaderName()) + ' leads</span>' +
      '<span class="spacer"></span>' + R.ptsChips(v.game.points, v.game.hidden) + '</div>' + body + '</div>';
  };

  H.results = function (v, R) {
    var r = v.lastResult || { title: 'Round over', lines: [], points: {} };
    var meta = null;
    v.games.forEach(function (g) { if (g.id === r.game) meta = g; });
    return '<div class="results center-col">' + R.mascot(r.skipped ? 'happy' : 'celebrate', 'mascot sm') +
      '<div class="h-title">' + esc(r.title) + '</div>' + (meta ? '<div class="h-line muted">' + gameName(meta) + '</div>' : '') +
      (r.skipped ? '<div class="h-line">Skipped. Points already earned are kept.</div>' : '') +
      (r.lines.length ? '<ul class="list big">' + r.lines.map(function (l) { return '<li>' + (l.pts ? '<span class="pts">' + esc(l.pts) + '</span>' : '') + esc(l.text) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="h-sub">Points this turn · 本轮得分</div>' + R.ptsChips(r.points, r.hidden) +
      (r.hidden && r.hidden.people ? '<div class="h-line muted">Your phone shows if one was yours. · 看自己的手机</div>' : '') +
      '<div class="h-line muted">Scores in ' + R.timer(v.timers.auto) + ' ' + R.btn('Next · 下一步', 'next', '', 'ghost small') + '</div></div>';
  };

  // The board's "next" only carries a name: show that player's figurine when exactly one player has it.
  function nextAv(n, v) {
    if (!n || !n.name || !v || !v.players || !PD.avatarHTML) return '';
    var m = v.players.filter(function (p) { return p.name === n.name; });
    return m.length === 1 ? '<span class="av-inline">' + PD.avatarHTML(m[0], 28, { bob: false }) + '</span> ' : '';
  }
  function nextLabel(n, v) {
    if (!n) return '';
    if (n.kind === 'reflect') return 'Next: New Year reflection · 新年回顾';
    if (n.kind === 'wish') return 'Next: lantern wishes · 许愿灯';
    return 'Next: ' + nextAv(n, v) + esc(n.name) + '\'s turn';
  }

  H.board = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; }).slice().sort(function (a, b) { return b.score - a.score; });
    var top = ps.length ? ps[0].score : 0, max = Math.max(1, top);
    var last = (v.lastResult && v.lastResult.points) || {};
    var hid = v.lastResult && v.lastResult.hidden;
    return '<div class="board-host"><div class="h-title">Scoreboard · 积分榜</div>' +
      (hid && hid.people ? '<div class="h-line muted">Last turn\'s points are secret: ' + hid.people + (hid.people === 1 ? ' person' : ' people') + ' scored. · 上一轮谁得分保密</div>' : '') +
      '<div class="board' + (ps.length > 8 ? ' many' : '') + '">' + ps.map(function (p) {
      var d = +last[p.id] || 0, lead = top > 0 && p.score === top;
      return '<div class="bar-row' + (lead ? ' top1' : '') + '"><div class="b-who">' + R.av(p, 's', { crown: lead, bob: false }) + '<span>' + esc(p.name) + '</span>' +
        (d ? '<span class="delta">+' + d + '</span>' : '') + '</div><div class="b-track"><div class="b-fill" style="width:' + Math.round(100 * p.score / max) + '%"></div></div>' +
        '<div class="b-tot">' + p.score + '</div></div>';
    }).join('') + '</div><div class="h-line">' + nextLabel(v.next, v) + ' · in ' + R.timer(v.timers.auto) + ' ' + R.btn('Go · 继续', 'next', '', 'ghost small') + '</div></div>';
  };

  H.reflect = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; });
    return '<div class="reflect-host center-col">' + R.lantern() + '<div class="h-kicker">New Year reflection · 新年回顾</div>' +
      '<div class="card prompt-card">' + bi(v.reflect.prompt, 'xl') + '</div>' +
      '<div class="h-line">Go around the room and share. Tap <b>I shared</b> on your phone: +1 each.</div>' +
      '<div class="av-row">' + ps.map(function (p) {
        var on = v.reflect.shared.indexOf(p.id) >= 0;
        return '<div class="av-tick' + (on ? ' done' : '') + '">' + R.av(p, 'm') + '<span class="av-n">' + esc(p.name) + '</span><span class="tick">' + (on ? '✓' : '') + '</span></div>';
      }).join('') + '</div>' + R.btn('Done · +1 each who shared', 'reflectdone', '', 'jade') +
      (v.timers.reflect ? '<div class="h-line muted">Moves on by itself in ' + R.timer(v.timers.reflect) + '</div>' : '') + '</div>';
  };

  H.wish = function (v, R) {
    var lit = v.wish.lit, total = Math.max(v.wish.total, v.wish.done);
    var ls = '';
    for (var i = 0; i < total; i++) ls += '<div class="wl' + (i < lit ? ' lit pop' : '') + '">' + LANTERN + '</div>';
    return '<div class="wish-host center-col"><div class="h-title">Lantern wishes · 许愿灯</div>' +
      '<div class="h-line">Everyone: write one secret wish for 2027 on your phone. No names are shown.</div>' +
      '<div class="lantern-row">' + ls + '</div>' +
      '<div class="h-big">' + lit + ' of ' + total + ' lanterns lit</div>' +
      '<div class="h-line muted">Floating up in ' + R.timer(v.timers.wish) + ' ' + R.btn('Float them now', 'floatnow', '', 'ghost small') + '</div></div>';
  };

  H.reveal = function (v, R) {
    var N = v.final.length, shown = Math.min(v.revealIdx, N - 1);
    return '<div class="reveal-host"><div class="h-title">Final scores · 最后得分</div><div class="h-line muted">From last place up. Drumroll, please!</div>' +
      '<div class="reveal-list' + (N > 7 ? ' many' : '') + '">' + v.final.map(function (x, i) {
        var on = i >= N - shown;
        if (!on) return '<div class="reveal-row hidden-row"><span class="rank">' + (i + 1) + '</span><span class="rname">? ? ?</span></div>';
        return '<div class="reveal-row' + (i === N - shown ? ' pop' : '') + '"><span class="rank">' + x.rank + '</span>' + R.av(x, 's', { bob: false }) +
          '<span class="rname">' + esc(x.name) + '</span><span class="rpts">' + x.score + '</span></div>';
      }).join('') + '</div><div class="h-line">' + (shown >= N - 1 ? 'And the Dumpling King is…' : 'Drumroll…') + ' ' + R.btn(shown >= N - 1 ? 'Reveal the Dumpling King!' : 'Reveal next', 'next', '', 'gold small') + '</div></div>';
  };

  H.winner = function (v, R) {
    var f = v.final, top = f.length ? f[0].score : 0;
    var kings = f.filter(function (x) { return x.score === top; });
    function pod(x, cls) {
      if (!x) return '<div class="pod ' + cls + '"></div>';
      return '<div class="pod ' + cls + '">' + R.av(x, 'm', { crown: x.rank === 1 }) + '<div class="pname">' + esc(x.name) + '</div><div class="pblock"><span class="place">' + x.rank + '</span><span class="ppts">' + x.score + ' pts</span></div></div>';
    }
    return '<div class="winner-host center-col" data-confetti="1"><div class="win-avs">' + kings.map(function (x) { return R.av(x, kings.length === 1 ? 'xl' : 'l', { crown: true, label: true }); }).join('') + R.mascot('crowned', 'mascot sm win-mascot') + '</div>' +
      (kings.length > 1 ? '<div class="h-kicker">It\'s a tie!</div>' : '') +
      '<div class="winner-name">' + kings.map(function (x) { return esc(x.name); }).join(' & ') + '</div>' +
      '<div class="winner-title">Dumpling King <span lang="zh-Hans">饺子王</span> <span class="py">jiǎozi wáng</span></div>' +
      '<div class="h-big">' + top + ' points</div>' +
      '<div class="podium">' + pod(f[1], 'p2') + pod(f[0], 'p1') + pod(f[2], 'p3') + '</div>' +
      R.btn('Lantern wall · 许愿灯', 'next', '', 'gold small') + '</div>';
  };

  H.wall = function (v, R) {
    var list = v.wishes && v.wishes.length ? v.wishes : ['新年快乐 Happy 2027!', '福 Good fortune', '平安 Peace'];
    var floats = list.map(function (w, i) {
      var f = list.length === 1 ? 0.5 : ((i * 0.618) % 1);
      return '<div class="lantern-w float" style="left:calc((100% - 160px) * ' + f.toFixed(3) + ');animation-duration:' + (16 + (i % 3) * 3) + 's;animation-delay:' + (i * 16 / Math.max(1, list.length)).toFixed(2) + 's">' +
        '<div class="cap"></div><div class="lbody">' + esc(w) + '</div><div class="tassel"></div></div>';
    }).join('');
    return '<div class="wall-host"><div class="h-title">Lantern wall · 许愿灯</div><div class="h-line muted">' + (v.wishes && v.wishes.length ? v.wishes.length + ' wishes for 2027. No names.' : 'No wishes this time, here\'s one from the dumpling.') + '</div>' +
      '<div class="sky">' + floats + '</div><div class="row center">' + R.btn('Play again · 再来一局', 'again', '', 'gold') + R.btn('New lobby', 'lobby', '', '') + R.btn('End', 'end', '', 'ghost') + '</div></div>';
  };

  H.ended = function () {
    return '<div class="center-col ended">' + (PD.mascot ? PD.mascot('celebrate', 'mascot') : '') + '<div class="h-title">Thanks for playing! 新年快乐！</div>' +
      '<div class="h-line">The room is closed. Names and photos were only on your phones for tonight.</div>' +
      '<button type="button" class="btn primary" data-local="newroom" data-v="1">Open a new room</button></div>';
  };

  H.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    var body = p.reason === 'leader'
      ? (v.leader ? '<div class="pz-av">' + R.av(v.leader.id, 'm', { bob: false }) + '</div>' : '') + '<div class="pz-t">Waiting for ' + esc(p.name) + '\'s phone… <span lang="zh-Hans">等' + esc(p.name) + '的手机</span></div><div class="pz-s">Timers are paused. ' + esc(p.name) + ': open the game page again.</div>' +
        (p.choices ? '<div class="row center">' + R.btn('Wait', 'lwait', '', 'ghost') + R.btn('Skip this turn', 'lskip', '', 'gold') + R.btn('Lead later', 'llater', '', '') + '</div>' : '')
      : '<div class="pz-t">Need ' + v.minP + ' players · 需要' + v.minP + '个人</div><div class="pz-s">Paused until enough phones are back.</div><div class="row center">' + R.btn('End the night', 'endnight', '', 'ghost') + '</div>';
    return '<div class="pause-banner" role="status">' + R.mascot('sleepy', 'mascot xs') + body + '</div>';
  };

  H.menu = function (v, R) {
    var s = v.settings, n = v.phase;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    function opt(label, val, on) { return R.btn(label, 'set', val, on ? 'chip on' : 'chip'); }
    return '<div class="menu-sheet host-menu" role="dialog" aria-label="Host controls"><div class="menu-card">' +
      '<div class="menu-top"><div class="title">Host controls</div>' + R.local('Close', 'menu', '', 'ghost small') + '</div>' +
      (n === 'game' || n === 'turn' || n === 'spin' || n === 'rules' ? R.btn('Skip this game', 'skipgame', '', 'gold wide') : '') +
      (v.turns && ['lobby', 'wish', 'reveal', 'winner', 'wall', 'ended'].indexOf(n) < 0 ? R.btn('End the night now (go to wishes)', 'endnight', '', 'ghost wide') : '') +
      '<div class="menu-sec">Settings</div>' +
      (n === 'lobby' ? '<div class="chips">' + opt('1 lap', 'laps:1', s.laps === 1) + opt('2 laps', 'laps:2', s.laps === 2) + '</div>' : '') +
      '<div class="chips">' + opt('Timers normal', 'timers:normal', s.timers === 'normal') + opt('Extended +50%', 'timers:extended', s.timers === 'extended') + '</div>' +
      '<div class="chips">' + opt('Forehead 60 s', 'fh:60', s.foreheadSecs === 60) + opt('Forehead 90 s', 'fh:90', s.foreheadSecs === 90) + '</div>' +
      '<div class="chips">' + opt(s.locked ? 'Room locked 🔒' : 'Lock room', s.locked ? 'lock:off' : 'lock:on', s.locked) + opt(s.sound ? 'Sound on' : 'Sound off', s.sound ? 'sound:off' : 'sound:on', s.sound) + '</div>' +
      '<div class="menu-sec">Players' + (n === 'lobby' ? ' (order = turn order)' : '') + '</div>' +
      '<div class="menu-players">' + ps.map(function (p, i) {
        return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + (p.connected ? '' : ' <small>(offline)</small>') + (p.pending ? ' <small>(joins next turn)</small>' : '') + '</span>' +
          (n === 'lobby' ? R.btn('↑', 'move', p.id + ':up', 'mini', i === 0 ? ' disabled' : '') + R.btn('↓', 'move', p.id + ':down', 'mini', i === ps.length - 1 ? ' disabled' : '') + R.btn('×', 'remove', p.id, 'mini danger', ' aria-label="Remove ' + esc(p.name) + '"')
            : R.btn(p.sitting ? 'Back in' : 'Sit out', 'sit', p.id, 'mini')) + '</div>';
      }).join('') + '</div>' +
      (n === 'lobby' || n === 'wall' || n === 'winner' ? R.btn('Close the room', 'end', '', 'ghost wide danger') : '') +
      '</div></div>';
  };

  PDR.hostScreen = function (v, R) {
    var main;
    switch (v.phase) {
      case 'lobby': main = H.lobby(v, R); break;
      case 'intro': main = H.intro(v, R); break;
      case 'turn': main = H.turn(v, R); break;
      case 'spin': main = v.spin ? H.spin(v, R) : H.turn(v, R); break;
      case 'rules': main = v.rules ? H.rules(v, R) : ''; break;
      case 'game': main = v.game ? H.game(v, R) : ''; break;
      case 'results': main = H.results(v, R); break;
      case 'board': main = H.board(v, R); break;
      case 'reflect': main = v.reflect ? H.reflect(v, R) : ''; break;
      case 'wish': main = v.wish ? H.wish(v, R) : ''; break;
      case 'reveal': main = v.final ? H.reveal(v, R) : ''; break;
      case 'winner': main = v.final ? H.winner(v, R) : ''; break;
      case 'wall': main = H.wall(v, R); break;
      case 'ended': main = H.ended(v, R); break;
      default: main = '';
    }
    var over = H.pause(v, R) + (v.welcome ? '<div class="welcome-banner pop">Welcome, ' + v.welcome.map(esc).join(' & ') + '! 欢迎！</div>' : '') +
      (R.ui.menu ? H.menu(v, R) : '');
    return { header: v.phase === 'ended' ? '' : H.header(v, R), main: main, over: over };
  };

  // =================================================================
  // PHONE
  // =================================================================
  var P = {};

  P.top = function (v, R) {
    var me = v.me;
    return '<div class="ph-top">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 's', { bob: false }) +
      '<div class="ph-me"><div class="ph-name">' + esc(me.name) + (me.vip ? ' <span class="badge vip">VIP</span>' : '') + '</div>' +
      '<div class="ph-sub">' + (v.turns && !me.watcher && !me.pending ? me.score + ' pts' + (me.rank ? ' · #' + me.rank : '') + ' · ' : '') + 'Room ' + esc(v.code) + '</div></div>' +
      (me.vip ? '<button type="button" class="btn small ghost ph-menu-btn" data-local="menu" data-v="1">VIP ⚙</button>' : '') + '</div>';
  };

  P.lobby = function (v, R) {
    var me = v.me;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    var connected = ps.filter(function (p) { return p.connected; }).length;
    var h = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') +
      '<div class="ph-big">You\'re in! 👋</div><div class="ph-task">Look at the big screen. · 看大屏幕</div></div>' +
      '<div class="row">' + R.local('Change my look · 换造型', 'edit', '1', 'ghost') + R.local('Change my name · 改名字', 'rename', R.ui.rename ? '' : '1', 'ghost') + '</div>';
    if (R.ui.rename) {
      h += '<form class="card rename-form" data-rename="1"><label class="lbl" for="rename-in">Your name · 你的名字</label>' +
        '<input id="rename-in" name="v" data-keep="rename" maxlength="12" value="' + esc(me.name) + '" autocomplete="off" aria-label="Your name">' +
        '<div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        '<div class="row">' + R.local('Cancel', 'rename', '', 'ghost') + '<button type="submit" class="btn gold">Save · 保存</button></div></form>';
    } else if (R.ui.msg) h += '<div class="form-msg err" role="alert">' + esc(R.ui.msg) + '</div>';
    if (me.vip) {
      h += '<div class="card vip-card"><div class="vip-h">You\'re the VIP · 房主</div>' +
        '<div class="muted">You start the game when everyone is in. ' + connected + ' here.</div>' +
        R.btn('Everybody\'s in! 开始', 'start', '', 'primary wide', connected < v.minP ? ' disabled' : '') +
        (connected < v.minP ? '<div class="muted center">Need ' + v.minP + ' players to start.</div>' : '') +
        '<div class="menu-sec">Turn order · 顺序</div><div class="menu-players">' + ps.map(function (p, i) {
          return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + '</span>' +
            R.btn('↑', 'move', p.id + ':up', 'mini', i === 0 ? ' disabled' : '') + R.btn('↓', 'move', p.id + ':down', 'mini', i === ps.length - 1 ? ' disabled' : '') +
            (p.id !== me.id ? R.btn('×', 'remove', p.id, 'mini danger', ' aria-label="Remove ' + esc(p.name) + '"') : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="menu-sec">How long? · 玩多久</div><div class="chips">' + R.btn('1 lap', 'set', 'laps:1', v.settings.laps === 1 ? 'chip on' : 'chip') + R.btn('2 laps', 'set', 'laps:2', v.settings.laps === 2 ? 'chip on' : 'chip') + '</div>' +
        '</div>';
    } else {
      h += '<div class="card"><b>Waiting for the VIP to start.</b><div class="muted">How it works: each person leads one 2-minute game, points add up, reflection halfway, lantern wishes at the end, then we crown the Dumpling King.</div></div>';
    }
    return h;
  };

  P.turn = function (v, R) {
    var me = v.me;
    if (!me.leader) {
      return R.lookUp(esc(R.leaderName()) + ' is picking a game…' + (v.timers.turn ? ' The wheel spins by itself in ' + R.timer(v.timers.turn) : '')) +
        (me.vip ? R.btn('Spin for ' + esc(R.leaderName()) + ' · 帮忙转', 'spin', '', 'ghost wide') : '');
    }
    var ui = R.ui;
    if (!ui.choosing) {
      return '<div class="ph-center">' + R.mascot('excited', 'mascot sm') + '<div class="ph-big">It\'s your turn! 轮到你了</div><div class="ph-task">Spin for a surprise, or pick a game yourself.</div>' +
        (v.timers.turn ? '<div class="muted">Auto-spin in ' + R.timer(v.timers.turn) + '</div>' : '') + '</div>' +
        '<div class="stack">' + R.btn('Spin 随机 🎲', 'spin', '', 'primary wide tall') + R.local('Choose a game 选游戏', 'choosing', '1', 'gold wide tall', ' data-browse="1"') + '</div>';
    }
    // Opening this list and tapping a tile send a "browse" act (data-browse), which gives the leader at least
    // another 60 s before the auto-spin. The countdown stays in the sticky foot so it's never a surprise.
    var sel = ui.sel;
    return '<div class="ph-task">Choose a game · 选游戏</div><div class="game-list">' + (v.choose || []).map(function (g) {
      return '<button type="button" class="game-item' + (sel === g.id ? ' on' : '') + '" data-local="sel" data-browse="1" data-v="' + esc(g.id) + '" style="border-color:' + esc(g.color) + '">' +
        '<span class="gi-name">' + esc(g.name.en) + ' <span lang="zh-Hans">' + esc(g.name.zh || '') + '</span></span><span class="gi-blurb">' + esc(fillText(g.blurb.en || '', v.settings)) + '</span>' +
        (g.blurb.zh ? '<span class="gi-blurb zh" lang="zh-Hans">' + esc(fillText(g.blurb.zh, v.settings)) + '</span>' : '') + '</button>';
    }).join('') + '</div><div class="sticky-foot">' +
      (v.timers.turn ? '<div class="sf-timer muted center">Auto-spin in ' + R.timer(v.timers.turn) + ' · 自动转</div>' : '') +
      '<div class="row">' + R.local('← Back', 'choosing', '', 'ghost') +
      R.btn('Play ▶', 'choose', sel || '', 'primary', sel ? '' : ' disabled') + '</div></div>';
  };

  P.rules = function (v, R) {
    var meta = v.rules.game, rr = rulesFor(meta.id, v.settings), me = v.me;
    var role = me.leader ? rr.role.leader : rr.role.others;
    var h = '<div class="ph-game-name" style="border-color:' + esc(meta.color) + '">' + bi(meta.name, 'm') + '</div>';
    if (me.leader) {
      h += '<div class="ph-task">You\'re the leader! 你是主持人</div><div class="card">' + R.ruleList(ruleLines(rr.short), true) + '</div>' +
        R.btn('I\'m ready · 准备好了', 'ready', '', 'primary wide tall');
    } else {
      h += (role ? '<div class="card role"><div class="r-en">' + esc(role.en) + '</div><div class="r-zh" lang="zh-Hans">' + esc(role.zh) + '</div></div>' : '') +
        R.lookUp('Rules are on the big screen');
      if (me.vip) h += R.btn('Start now · 开始', 'startnow', '', 'ghost wide');
    }
    return h;
  };

  P.results = function (v, R) {
    var me = v.me, canNext = me.vip || (v.lastResult && v.lastResult.leader === me.id);
    var h = '<div class="ph-result ' + (v.myPts ? 'good' : '') + '"><div class="ph-big">' + (v.myPts ? '+' + v.myPts + ' for you!' : 'No points this turn') + '</div>' +
      '<div class="muted">' + esc(v.lastResult ? v.lastResult.title : '') + '</div></div>' + R.lookUp('');
    if (me.vip || canNext) h += R.btn('See the scores · 看分数', 'next', '', 'gold wide');
    return h;
  };

  P.board = function (v, R) {
    var me = v.me;
    var nx = v.next ? (v.next.kind === 'turn' ? 'Next: ' + nextAv(v.next, v) + esc(v.next.name) + (v.next.name === me.name ? ' (you!)' : '') : v.next.kind === 'reflect' ? 'Next: New Year reflection' : 'Next: lantern wishes') : '';
    return '<div class="ph-center"><div class="ph-big">' + me.score + ' points</div><div class="ph-task">You\'re #' + (me.rank || '–') + ' · 第' + (me.rank || '–') + '名</div>' +
      '<div class="muted">' + nx + '</div></div>' + (me.vip || (v.lastResult && v.lastResult.leader === me.id) ? R.btn('Continue · 继续', 'next', '', 'primary wide') : '');
  };

  P.reflect = function (v, R) {
    var me = v.me, r = v.reflect;
    var h = '<div class="card prompt-card">' + R.lantern() + bi(r.prompt, 'm') + '</div>' +
      '<div class="ph-task">Share your answer out loud, then tap:</div>' +
      R.btn(r.mine ? 'I shared ✓ · 我分享了' : 'I shared · 我分享了', 'shared', r.mine ? 'off' : 'on', (r.mine ? 'jade' : 'ghost') + ' wide tall', ' aria-pressed="' + (r.mine ? 'true' : 'false') + '"') +
      (v.timers.reflect ? '<div class="muted center">Moves on in ' + R.timer(v.timers.reflect) + '</div>' : '');
    if (me.vip) {
      h += '<div class="card vip-card"><div class="vip-h">VIP: tick anyone who shared</div><div class="chips">' +
        v.players.filter(function (p) { return !p.watcher && !p.pending; }).map(function (p) {
          var on = r.shared && r.shared.indexOf(p.id) >= 0;
          return R.btn(R.av(p, 26, { bob: false }) + ' ' + esc(p.name) + (on ? ' ✓' : ''), 'vshare', p.id, on ? 'chip on has-av' : 'chip has-av');
        }).join('') + '</div>' + R.btn('Done · +1 each who shared', 'reflectdone', '', 'jade wide') + '</div>';
    }
    return h;
  };

  P.wish = function (v, R) {
    var me = v.me, w = v.wish;
    var h;
    if (w.done) {
      h = '<div class="ph-center">' + R.lantern() + '<div class="ph-big">' + (w.done === 'wish' ? 'Your lantern is lit ✓' : 'Skipped') + '</div>' +
        '<div class="muted">' + w.lit + ' of ' + w.total + ' lanterns lit. Look up! 👀</div></div>';
    } else {
      h = '<div class="ph-task">Make a lantern wish · 许个新年愿望</div><div class="muted">One secret wish for 2027. No names are shown on the big screen.</div>' +
        '<form class="wish-form" data-form="wish"><textarea name="v" data-keep="wish" maxlength="80" rows="4" placeholder="In 2027 I wish…" aria-label="Your wish for 2027"></textarea>' +
        '<div class="count-small"><span data-count-for="wish">0</span> / 80</div><div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        '<div class="row"><button type="button" class="btn ghost" data-act="wish" data-v="">Skip</button><button type="submit" class="btn gold">Hang my lantern 🏮</button></div></form>';
    }
    if (me.vip) h += R.btn('Float them now', 'floatnow', '', 'ghost wide');
    return h;
  };

  P.reveal = function (v, R) {
    var m = v.mine;
    if (!m) return R.lookUp('');
    return R.lookUp(m.revealed ? 'You finished <b>#' + m.rank + '</b> with ' + m.score + ' points' : 'Final scores, from last place up…') +
      (v.me.vip ? R.btn('Reveal next', 'next', '', 'gold wide') : '');
  };

  P.winner = function (v, R) {
    var m = v.mine, me = v.me;
    var h = m && m.king
      ? '<div class="ph-center king">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l', { crown: true }) + '<div class="ph-big">You\'re the Dumpling King! 饺子王！</div><div class="muted">' + m.score + ' points</div>' + R.mascot('crowned', 'mascot sm') + '</div>'
      : '<div class="ph-center"><div class="ph-big">' + (m ? '#' + m.rank + ' · ' + m.score + ' points' : 'Look up!') + '</div>' + R.lookUp('') + '</div>';
    if (me.vip) h += R.btn('Lantern wall · 许愿灯', 'next', '', 'gold wide');
    return h;
  };

  P.wall = function (v, R) {
    if (!v.me.vip) return R.lookUp('Lantern wall! Waiting for the VIP: play again or finish.');
    return R.lookUp('The lanterns are floating!') + '<div class="stack">' + R.btn('Play again (same players) · 再来一局', 'again', '', 'gold wide tall') +
      R.btn('New lobby', 'lobby', '', 'wide') + R.btn('End the night', 'end', '', 'ghost wide') + '</div>';
  };

  P.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    if (p.reason === 'leader') {
      if (v.me.leader) return '';
      return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + (v.leader ? R.av(v.leader.id, 28, { bob: false }) + ' ' : '') + 'Waiting for ' + esc(p.name) + '\'s phone… <span lang="zh-Hans">等一下</span>' +
        (v.me.vip && p.choices ? '<div class="row">' + R.btn('Wait', 'lwait', '', 'ghost small') + R.btn('Skip turn', 'lskip', '', 'gold small') + R.btn('Lead later', 'llater', '', 'small') + '</div>' : '') + '</div>';
    }
    return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + 'Need ' + v.minP + ' players. Paused.' + (v.me.vip ? '<div class="row">' + R.btn('End the night', 'endnight', '', 'ghost small') + '</div>' : '') + '</div>';
  };

  P.menu = function (v, R) {
    var s = v.settings, n = v.phase, me = v.me;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    function opt(label, val, on) { return R.btn(label, 'set', val, on ? 'chip on' : 'chip'); }
    return '<div class="menu-sheet"><div class="menu-card"><div class="menu-top"><div class="title">VIP controls</div>' + R.local('Close', 'menu', '', 'ghost small') + '</div>' +
      (n === 'game' || n === 'turn' || n === 'spin' || n === 'rules' ? R.btn('Skip this game', 'skipgame', '', 'gold wide') : '') +
      (v.turns && ['lobby', 'wish', 'reveal', 'winner', 'wall', 'ended'].indexOf(n) < 0 ? R.btn('End the night now', 'endnight', '', 'ghost wide') : '') +
      '<div class="chips">' + opt('Timers normal', 'timers:normal', s.timers === 'normal') + opt('Extended +50%', 'timers:extended', s.timers === 'extended') + '</div>' +
      '<div class="chips">' + opt('Forehead 60 s', 'fh:60', s.foreheadSecs === 60) + opt('90 s', 'fh:90', s.foreheadSecs === 90) + '</div>' +
      '<div class="chips">' + opt(s.locked ? 'Room locked 🔒' : 'Lock room', s.locked ? 'lock:off' : 'lock:on', s.locked) + '</div>' +
      (n !== 'lobby' ? '<div class="menu-sec">Sit out · 暂停参加</div><div class="menu-players">' + ps.map(function (p) {
        return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + (p.id === me.id ? ' (you)' : '') + (p.connected ? '' : ' <small>(offline)</small>') + '</span>' +
          R.btn(p.sitting ? 'Back in' : 'Sit out', 'sit', p.id, 'mini') + '</div>';
      }).join('') + '</div>' : '') + '</div></div>';
  };

  PDR.phoneScreen = function (v, R) {
    var me = v.me;
    var body;
    if (me.watcher && v.phase !== 'ended') body = '<div class="ph-center"><div class="ph-big">You\'re watching · 观众</div><div class="muted">The room is full or locked, so you\'re in the audience tonight.</div></div>' + R.lookUp('');
    else if (me.pending && v.phase !== 'lobby') body = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') + '<div class="ph-big">You\'re in!</div><div class="ph-task">You\'ll join at the next turn. 下一轮加入</div></div>' + R.lookUp('');
    else {
      switch (v.phase) {
        case 'lobby': body = P.lobby(v, R); break;
        case 'intro': body = R.lookUp('Here\'s how tonight works') + (me.vip ? R.btn('Skip intro', 'skipintro', '', 'ghost wide') : ''); break;
        case 'turn': body = P.turn(v, R); break;
        case 'spin': body = R.lookUp('Spinning the wheel…'); break;
        case 'rules': body = v.rules ? P.rules(v, R) : R.lookUp(''); break;
        case 'game':
          if (v.game && v.game.inGame && v.game.view) {
            var def = PDR.getGame(v.game.meta.id);
            try { body = v.game.view.error ? R.lookUp('') : def.renderPhone(v.game.view, R); } catch (e) { body = R.lookUp(''); }
          } else body = R.lookUp(me.sitting ? 'You\'re sitting out this one.' : '');
          break;
        case 'results': body = P.results(v, R); break;
        case 'board': body = P.board(v, R); break;
        case 'reflect': body = v.reflect ? P.reflect(v, R) : ''; break;
        case 'wish': body = v.wish ? P.wish(v, R) : ''; break;
        case 'reveal': body = P.reveal(v, R); break;
        case 'winner': body = P.winner(v, R); break;
        case 'wall': body = P.wall(v, R); break;
        case 'ended': body = '<div class="ph-center"><div class="ph-big">Thanks for playing! 新年快乐！</div></div>'; break;
        default: body = R.lookUp('');
      }
    }
    var fullscreen = v.phase === 'game' && v.game && v.game.view && v.game.view.step === 'play' && v.game.view.leader;
    return {
      top: fullscreen ? '' : P.top(v, R),
      body: body,
      over: P.pause(v, R) + (R.ui.menu && me.vip ? P.menu(v, R) : '')
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
