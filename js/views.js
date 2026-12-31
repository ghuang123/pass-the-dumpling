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
          '<div class="rc-line" aria-label="' + esc(o.label || 'Starts by itself') + '"><span class="cue-i sm" aria-hidden="true">⏱️</span> ' + R.timer(endAt, { tick: !!o.tick }) + ' · <span lang="zh-Hans">自动开始</span></div>' +
          '<div class="rc-warn" role="alert" aria-label="Starting in a few seconds! Get ready!"><span aria-hidden="true">⚡</span> Get ready! · <span lang="zh-Hans">准备！</span></div></div>';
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
        return '<div class="lookup">' + R.mascot('thinking', 'mascot sm') + '<div class="lookup-t"><span class="cue-i" aria-hidden="true">👀</span> Look up · <span lang="zh-Hans">看大屏幕</span></div>' +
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
        if (buzzer) rows.push('<li class="no buzz"><span class="mk">✗</span>' + esc(buzzer.en) + (buzzer.zh ? ' <span class="zh" lang="zh-Hans">' + esc(buzzer.zh) + '</span>' : '') + ' <small aria-label="at the buzzer">⏰</small></li>');
        return rows.length ? '<ul class="wlist">' + rows.join('') + '</ul>' : '<div class="muted center">🤷 No words · <span lang="zh-Hans">没有词</span></div>';
      },
      // hidden = {people, total} for a game whose points must not name anyone (Most likely): one count chip, no names.
      ptsChips: function (points, hidden) {
        if (hidden) {
          if (!hidden.people) return '<div class="muted">🤷 No points · <span lang="zh-Hans">没有分</span></div>';
          var who = hidden.people + (hidden.people === 1 ? ' person' : ' people');
          return '<div class="pts-chips"><span class="pts-chip anon">' + (hidden.total === hidden.people ? '+1 each for ' + who + ' · ' + hidden.people + '人各+1'
            : '+' + hidden.total + ' for ' + who + ' · ' + hidden.people + '人共+' + hidden.total) + '</span></div>';
        }
        var ids = Object.keys(points || {}).filter(function (id) { return points[id]; });
        if (!ids.length) return '<div class="muted">🤷 No points · <span lang="zh-Hans">没有分</span></div>';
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
      },
      // Icon-first cue: one big emoji (aria-hidden: the words next to it say the same) + 2-5 words + short Chinese.
      // en / zh are HTML (escape names before passing them).
      cue: function (icon, en, zh, cls) { return PDR.cue(icon, en, zh, cls); },
      // The game's picture card (3 picture steps + points line) or '' when the data has none.
      pics: function (id, cls) { return PDR.picCard(id, cls); },
      // Small "More · 详细" toggle, collapsed by default: the full text stays one tap away.
      more: function (inner, cls) { return PDR.more(inner, cls); },
      // Big points result for a phone: "+2 🎉" (or "0 🤷"); the full sentence is the aria-label.
      ptsBig: function (n, cls) {
        return '<div class="ph-big' + (cls ? ' ' + cls : '') + '" aria-label="' + (n ? (n > 0 ? '+' : '') + n + ' for you!' : 'No points this time') + '">' + (n ? (n > 0 ? '+' : '') + n + ' 🎉' : '0 🤷') + '</div>';
      }
    };
    return R;
  };

  function gameName(meta) { return meta ? esc(meta.name.en) + (meta.name.zh ? ' <span lang="zh-Hans">' + esc(meta.name.zh) + '</span>' : '') : ''; }

  // ---- word diet (Dec 31): icon-first helpers shared by the shell and the games ----
  PDR.cue = function (icon, en, zh, cls) {
    return '<div class="cue' + (cls ? ' ' + cls : '') + '">' + (icon ? '<span class="cue-i" aria-hidden="true">' + icon + '</span>' : '') +
      '<span class="cue-t">' + (en || '') + (zh ? ' · <span lang="zh-Hans">' + zh + '</span>' : '') + '</span></div>';
  };
  PDR.more = function (inner, cls) {
    if (!inner) return '';
    return '<details class="more' + (cls ? ' ' + cls : '') + '"><summary>More · <span lang="zh-Hans">详细</span></summary><div class="more-in">' + inner + '</div></details>';
  };
  PDR.picCard = function (id, cls) {
    var c = PD.ruleCards && PD.ruleCards[id];
    if (!c || !c.pics) return '';
    return '<div class="pic-card' + (cls ? ' ' + cls : '') + '"><ol class="pic-row">' + c.pics.slice(0, 3).map(function (p) {
      return '<li class="pic"><span class="pic-i" aria-hidden="true">' + esc(p.i) + '</span><span class="pic-en">' + esc(p.en) + '</span><span class="pic-zh" lang="zh-Hans">' + esc(p.zh) + '</span></li>';
    }).join('') + '</ol>' + (c.pts ? '<div class="pts-line">' + esc(c.pts.en) + ' · <span lang="zh-Hans">' + esc(c.pts.zh) + '</span></div>' : '') + '</div>';
  };
  PDR.gameIcon = function (id) { var c = PD.ruleCards && PD.ruleCards[id]; return c && c.icon ? c.icon : '🎲'; };

  // =================================================================
  // HOST SCREEN
  // =================================================================
  var H = {};

  H.header = function (v, R) {
    var j = R.join || {};
    var act = v.players.filter(function (p) { return !p.watcher; });
    return '<div class="hh' + (act.length > 8 && v.phase !== 'lobby' ? ' many' : '') + '">' +
      '<div class="hh-brand">' + R.mascot('happy', 'mascot xs') + '<div><div class="hh-title">Pass the Dumpling <span lang="zh-Hans">传饺子</span></div>' +
      (v.turns && ['lobby', 'ended'].indexOf(v.phase) < 0 ? '<div class="hh-sub" aria-label="Turn ' + Math.max(1, v.turn) + ' of ' + v.turns + '"><span aria-hidden="true">🎲</span> ' + Math.max(1, v.turn) + ' / ' + v.turns + '</div>' : '<div class="hh-sub">Game room · <span lang="zh-Hans">游戏室</span></div>') + '</div></div>' +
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
      PDR.cue('📷', 'Scan', '扫一扫', 'lj-step') +
      '<div class="lj-qr">' + (j.qrBig || '') + '</div>' +
      '<div class="lj-or" aria-label="or open ' + esc(j.short || '') + ' and type the code">or · <span lang="zh-Hans">或</span> 🔗 <b class="lj-url">' + esc(j.short || '') + '</b> + 🔑</div>' +
      '<div class="lj-code" aria-label="Room code">' + esc(v.code).split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>' +
      PDR.cue('✍️', 'Your name', '名字', 'lj-help') +
      '</div>' +
      '<div class="lobby-side">' +
      '<div class="ls-head"><div class="title"><span aria-hidden="true">👋</span> Who\'s here · <span lang="zh-Hans">谁来了</span></div><div class="ls-count" aria-label="' + ps.length + ' of ' + v.maxP + '">' + ps.length + ' / ' + v.maxP + '</div></div>' +
      (ps.length ? '<div class="lobby-avs' + (ps.length > 8 ? ' many' : '') + '">' + ps.map(function (p, i) {
        return '<div class="lobby-av pop' + (p.connected ? '' : ' off') + '">' + R.av(p, 'm') + '<div class="la-n"><span class="seat">' + (i + 1) + '</span>' + esc(p.name) + '</div>' +
          (p.id === v.vip ? '<div class="badge vip">VIP</div>' : '') + (p.connected ? '' : '<div class="badge off" aria-label="reconnecting">📶…</div>') + '</div>';
      }).join('') + '</div>' : '<div class="lobby-empty">' + R.mascot('happy', 'mascot') + PDR.cue('📱', 'Waiting…', '等人') + '</div>') +
      (watchers ? '<div class="muted" aria-label="' + watchers + ' watching">+ ' + watchers + ' 👀</div>' : '') +
      '<div class="ls-foot">' +
      (connected < v.minP ? '<div class="need"><span aria-hidden="true">👥</span> Need ' + v.minP + ' · <span lang="zh-Hans">至少' + v.minP + '人</span></div>'
        : '<div class="need ok">' + (vip ? '⭐ ' + esc(vip.name) + ' starts · <span lang="zh-Hans">房主开始</span>' : '✅ Ready! · <span lang="zh-Hans">好了</span>') + '</div>' + R.btn('▶ Everybody\'s in! · 开始', 'start', '', 'primary')) +
      '<div class="muted" aria-label="' + v.settings.laps + ' lap' + (v.settings.laps > 1 ? 's' : '') + ', about ' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + ' minutes, timers ' + esc(v.settings.timers) + (v.settings.locked ? ', room locked' : '') + '">🔁 ' + v.settings.laps + ' · ⏱️ ~' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + ' min' + (v.settings.timers === 'extended' ? ' · ⏳ +50%' : '') + (v.settings.locked ? ' · 🔒' : '') + '</div>' +
      '</div></div></div>';
  };

  H.intro = function (v, R) {
    var ov = (PD.roomRules && PD.roomRules.overview) || {};
    return '<div class="intro center-col">' + R.mascot('happy', 'mascot') +
      '<div class="h-title" aria-label="Here\'s how tonight works"><span aria-hidden="true">🥟</span> Tonight · <span lang="zh-Hans">今晚怎么玩</span></div>' +
      (PDR.picCard('overview') ? '<div class="card big-rules pics">' + PDR.picCard('overview', 'big') + PDR.more(R.ruleList(ruleLines(ov.steps), true)) + '</div>'
        : '<div class="card big-rules">' + R.ruleList(ruleLines(ov.steps), true) + '</div>') +
      '<div class="h-line"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.intro) + ' ' + R.btn('⏭ Skip · 跳过', 'skipintro', '', 'ghost small') + '</div></div>';
  };

  H.turn = function (v, R) {
    var L = v.leader;
    return '<div class="turn center-col">' + (L ? R.av(L.id, 'l') : '') +
      '<div class="h-kicker" aria-label="Turn ' + v.turn + ' of ' + v.turns + '"><span aria-hidden="true">🎲</span> ' + v.turn + ' / ' + v.turns + '</div>' +
      '<div class="h-title">' + esc(L ? L.name : '') + '\'s turn! <span lang="zh-Hans">轮到' + esc(L ? L.name : '') + '了</span></div>' +
      PDR.cue('📱', 'Spin or choose', '转或选', 'h-line') +
      '<div class="h-line muted">' + R.btn('🎲 Spin · 转', 'spin', '', 'ghost small', ' aria-label="Spin for them"') + '</div>' +
      '<div class="game-dots">' + v.games.filter(function (g) { return v.eligible.indexOf(g.id) >= 0; }).map(function (g) {
        return '<span style="' + esc(PD.tileStyle ? PD.tileStyle(g.color) : '') + '"><span aria-hidden="true">' + PDR.gameIcon(g.id) + '</span> ' + esc(g.name.en) + '</span>';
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
    return '<div class="spin center-col"><div class="h-title"><span aria-hidden="true">🎲</span> Spinning… · <span lang="zh-Hans">转一转</span></div>' +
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
    var pics = PDR.picCard(meta.id, 'big');
    var full = (rr.intro && !short ? '<div class="rh-intro">' + R.ruleList(ruleLines(rr.intro).slice(0, 1)) + '</div>' : '') + page1 + page2;
    return '<div class="rules-host' + (short ? ' short' : ' paged') + (flipped ? ' flip' : '') + '"' + (pics ? ' data-pics="1"' : '') + (flipAt ? ' data-flip-at="' + flipAt + '"' : '') + '>' +
      '<div class="rh-top"><div class="rh-swatch" style="background:' + esc(meta.color) + '"></div><div class="rh-name">' + bi(meta.name, 'xl') + '</div>' +
      (short || pics ? '' : '<div class="rh-pages" aria-hidden="true"><b class="d1"></b><b class="d2"></b></div>') +
      '<div class="rh-lead" aria-label="Leader: ' + esc(R.leaderName()) + '"><span aria-hidden="true">👑</span> ' + esc(R.leaderName()) + '</div></div>' +
      (pics ? pics + PDR.more(full, 'rh-more') : full) +
      '<div class="rh-foot" aria-label="Starting soon, or the leader taps I\'m ready"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.rules, { tick: true }) + ' ' + R.btn('▶ Start · 开始', 'startnow', '', 'primary small') + '</div>' +
      '</div>';
  };

  H.game = function (v, R) {
    var meta = v.game.meta, def = PDR.getGame(meta.id), body = '';
    if (v.game.view && v.game.view.error) body = '<div class="card">This game had a problem drawing. Points are safe.</div>';
    else { try { body = def.renderHost(v.game.view, R); } catch (e) { body = '<div class="card">This game had a problem drawing. Points are safe.</div>'; } }
    return '<div class="game-host"><div class="gh-top"><span class="gh-name" style="border-color:' + esc(meta.color) + '"><span aria-hidden="true">' + PDR.gameIcon(meta.id) + '</span> ' + gameName(meta) + '</span>' +
      '<span class="gh-lead" aria-label="' + esc(R.leaderName()) + ' leads">' + R.av(v.leader ? v.leader.id : '', 's', { bob: false, mini: true }) + '<span aria-hidden="true">👑</span> ' + esc(R.leaderName()) + '</span>' +
      '<span class="spacer"></span>' + R.ptsChips(v.game.points, v.game.hidden) + '</div>' + body + '</div>';
  };

  H.results = function (v, R) {
    var r = v.lastResult || { title: 'Round over', lines: [], points: {} };
    var meta = null;
    v.games.forEach(function (g) { if (g.id === r.game) meta = g; });
    return '<div class="results center-col">' + R.mascot(r.skipped ? 'happy' : 'celebrate', 'mascot sm') +
      '<div class="h-title">' + esc(r.title) + '</div>' + (meta ? '<div class="h-line muted">' + gameName(meta) + '</div>' : '') +
      (r.skipped ? '<div class="h-line" aria-label="Skipped. Points already earned are kept.">⏭ Skipped · <span lang="zh-Hans">跳过</span></div>' : '') +
      (r.lines.length ? '<ul class="list big">' + r.lines.map(function (l) { return '<li>' + (l.pts ? '<span class="pts">' + esc(l.pts) + '</span>' : '') + esc(l.text) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="h-sub"><span aria-hidden="true">🏆</span> Points · <span lang="zh-Hans">得分</span></div>' + R.ptsChips(r.points, r.hidden) +
      (r.hidden && r.hidden.people ? PDR.cue('📱', 'Check your phone', '看手机', 'h-line muted') : '') +
      '<div class="h-line muted"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.auto) + ' ' + R.btn('⏭ Next · 下一步', 'next', '', 'ghost small') + '</div></div>';
  };

  // The board's "next" only carries a name: show that player's figurine when exactly one player has it.
  function nextAv(n, v) {
    if (!n || !n.name || !v || !v.players || !PD.avatarHTML) return '';
    var m = v.players.filter(function (p) { return p.name === n.name; });
    return m.length === 1 ? '<span class="av-inline">' + PD.avatarHTML(m[0], 28, { bob: false }) + '</span> ' : '';
  }
  function nextLabel(n, v) {
    if (!n) return '';
    if (n.kind === 'reflect') return '<span aria-label="Next">➡️</span> 🏮 New Year · <span lang="zh-Hans">新年回顾</span>';
    if (n.kind === 'wish') return '<span aria-label="Next">➡️</span> 🏮 Wishes · <span lang="zh-Hans">许愿灯</span>';
    return '<span aria-label="Next">➡️</span> ' + nextAv(n, v) + esc(n.name);
  }

  H.board = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; }).slice().sort(function (a, b) { return b.score - a.score; });
    var top = ps.length ? ps[0].score : 0, max = Math.max(1, top);
    var last = (v.lastResult && v.lastResult.points) || {};
    var hid = v.lastResult && v.lastResult.hidden;
    return '<div class="board-host"><div class="h-title"><span aria-hidden="true">🏆</span> Scoreboard · <span lang="zh-Hans">积分榜</span></div>' +
      (hid && hid.people ? '<div class="h-line muted" aria-label="Last turn\'s points are secret: ' + hid.people + (hid.people === 1 ? ' person' : ' people') + ' scored."><span aria-hidden="true">🤫</span> ' + hid.people + ' scored · <span lang="zh-Hans">' + hid.people + '人得分</span></div>' : '') +
      '<div class="board' + (ps.length > 8 ? ' many' : '') + '">' + ps.map(function (p) {
      var d = +last[p.id] || 0, lead = top > 0 && p.score === top;
      return '<div class="bar-row' + (lead ? ' top1' : '') + '"><div class="b-who">' + R.av(p, 's', { crown: lead, bob: false }) + '<span>' + esc(p.name) + '</span>' +
        (d ? '<span class="delta">+' + d + '</span>' : '') + '</div><div class="b-track"><div class="b-fill" style="width:' + Math.round(100 * p.score / max) + '%"></div></div>' +
        '<div class="b-tot">' + p.score + '</div></div>';
    }).join('') + '</div><div class="h-line">' + nextLabel(v.next, v) + ' · ⏱️ ' + R.timer(v.timers.auto) + ' ' + R.btn('▶ Go · 继续', 'next', '', 'ghost small') + '</div></div>';
  };

  H.reflect = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; });
    return '<div class="reflect-host center-col">' + R.lantern() + '<div class="h-kicker">New Year reflection · <span lang="zh-Hans">新年回顾</span></div>' +
      '<div class="card prompt-card">' + bi(v.reflect.prompt, 'xl') + '</div>' +
      PDR.cue('🗣️', 'Share out loud · ✋ +1', '轮流分享', 'h-line') +
      '<div class="av-row">' + ps.map(function (p) {
        var on = v.reflect.shared.indexOf(p.id) >= 0;
        return '<div class="av-tick' + (on ? ' done' : '') + '">' + R.av(p, 'm') + '<span class="av-n">' + esc(p.name) + '</span><span class="tick">' + (on ? '✓' : '') + '</span></div>';
      }).join('') + '</div>' + R.btn('✅ Done · 完成', 'reflectdone', '', 'jade', ' aria-label="Done: +1 each who shared"') +
      (v.timers.reflect ? '<div class="h-line muted"><span aria-label="Moves on by itself in">⏱️</span> ' + R.timer(v.timers.reflect) + '</div>' : '') + '</div>';
  };

  H.wish = function (v, R) {
    var lit = v.wish.lit, total = Math.max(v.wish.total, v.wish.done);
    var ls = '';
    for (var i = 0; i < total; i++) ls += '<div class="wl' + (i < lit ? ' lit pop' : '') + '">' + LANTERN + '</div>';
    return '<div class="wish-host center-col"><div class="h-title"><span aria-hidden="true">🏮</span> Lantern wishes · <span lang="zh-Hans">许愿灯</span></div>' +
      PDR.cue('✍️', 'Write a secret wish', '写个心愿', 'h-line') +
      '<div class="lantern-row">' + ls + '</div>' +
      '<div class="h-big" aria-label="' + lit + ' of ' + total + ' lanterns lit">' + lit + ' / ' + total + ' 🏮</div>' +
      '<div class="h-line muted"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.wish) + ' ' + R.btn('🎈 Float now · 放飞', 'floatnow', '', 'ghost small') + '</div></div>';
  };

  H.reveal = function (v, R) {
    var N = v.final.length, shown = Math.min(v.revealIdx, N - 1);
    return '<div class="reveal-host"><div class="h-title"><span aria-hidden="true">🏆</span> Final scores · <span lang="zh-Hans">最后得分</span></div>' +
      '<div class="reveal-list' + (N > 7 ? ' many' : '') + '">' + v.final.map(function (x, i) {
        var on = i >= N - shown;
        if (!on) return '<div class="reveal-row hidden-row"><span class="rank">' + (i + 1) + '</span><span class="rname">? ? ?</span></div>';
        return '<div class="reveal-row' + (i === N - shown ? ' pop' : '') + '"><span class="rank">' + x.rank + '</span>' + R.av(x, 's', { bob: false }) +
          '<span class="rname">' + esc(x.name) + '</span><span class="rpts">' + x.score + '</span></div>';
      }).join('') + '</div><div class="h-line"><span aria-hidden="true">🥁</span> ' + R.btn(shown >= N - 1 ? '👑 Reveal! · 揭晓' : '⏭ Next · 下一个', 'next', '', 'gold small', shown >= N - 1 ? ' aria-label="Reveal the Dumpling King"' : ' aria-label="Reveal next"') + '</div></div>';
  };

  H.winner = function (v, R) {
    var f = v.final, top = f.length ? f[0].score : 0;
    var kings = f.filter(function (x) { return x.score === top; });
    function pod(x, cls) {
      if (!x) return '<div class="pod ' + cls + '"></div>';
      return '<div class="pod ' + cls + '">' + R.av(x, 'm', { crown: x.rank === 1 }) + '<div class="pname">' + esc(x.name) + '</div><div class="pblock"><span class="place">' + x.rank + '</span><span class="ppts">' + x.score + ' pts</span></div></div>';
    }
    return '<div class="winner-host center-col" data-confetti="1"><div class="win-avs">' + kings.map(function (x) { return R.av(x, kings.length === 1 ? 'xl' : 'l', { crown: true, label: true }); }).join('') + R.mascot('crowned', 'mascot sm win-mascot') + '</div>' +
      (kings.length > 1 ? '<div class="h-kicker">🤝 Tie! · <span lang="zh-Hans">平手</span></div>' : '') +
      '<div class="winner-name">' + kings.map(function (x) { return esc(x.name); }).join(' & ') + '</div>' +
      '<div class="winner-title">Dumpling King <span lang="zh-Hans">饺子王</span> <span class="py">jiǎozi wáng</span></div>' +
      '<div class="h-big" aria-label="' + top + ' points"><span aria-hidden="true">🏆</span> ' + top + '</div>' +
      '<div class="podium">' + pod(f[1], 'p2') + pod(f[0], 'p1') + pod(f[2], 'p3') + '</div>' +
      R.btn('🏮 Lantern wall · 许愿灯', 'next', '', 'gold small') + '</div>';
  };

  H.wall = function (v, R) {
    var list = v.wishes && v.wishes.length ? v.wishes : ['新年快乐 Happy 2027!', '福 Good fortune', '平安 Peace'];
    var floats = list.map(function (w, i) {
      var f = list.length === 1 ? 0.5 : ((i * 0.618) % 1);
      return '<div class="lantern-w float" style="left:calc((100% - 160px) * ' + f.toFixed(3) + ');animation-duration:' + (16 + (i % 3) * 3) + 's;animation-delay:' + (i * 16 / Math.max(1, list.length)).toFixed(2) + 's">' +
        '<div class="cap"></div><div class="lbody">' + esc(w) + '</div><div class="tassel"></div></div>';
    }).join('');
    return '<div class="wall-host"><div class="h-title"><span aria-hidden="true">🏮</span> Lantern wall · <span lang="zh-Hans">许愿灯</span></div>' + (v.wishes && v.wishes.length ? '<div class="h-line muted" aria-label="' + v.wishes.length + ' wishes for 2027">🏮 × ' + v.wishes.length + '</div>' : '') +
      '<div class="sky">' + floats + '</div><div class="row center">' + R.btn('🔁 Play again · 再来一局', 'again', '', 'gold') + R.btn('🏠 New lobby · 新房间', 'lobby', '', '') + R.btn('⏹ End · 结束', 'end', '', 'ghost') + '</div></div>';
  };

  H.ended = function () {
    return '<div class="center-col ended">' + (PD.mascot ? PD.mascot('celebrate', 'mascot') : '') + '<div class="h-title">Thanks for playing! 新年快乐！</div>' +
      PDR.cue('🔒', 'Room closed', '房间已关', 'h-line') +
      '<button type="button" class="btn primary" data-local="newroom" data-v="1">🏠 New room · 新房间</button></div>';
  };

  H.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    var body = p.reason === 'leader'
      ? (v.leader ? '<div class="pz-av">' + R.av(v.leader.id, 'm', { bob: false }) + '</div>' : '') + '<div class="pz-t"><span aria-hidden="true">⏳</span> Waiting for ' + esc(p.name) + ' · <span lang="zh-Hans">等' + esc(p.name) + '的手机</span></div><div class="pz-s" aria-label="Timers are paused">⏸ Paused · <span lang="zh-Hans">暂停</span></div>' +
        (p.choices ? '<div class="row center">' + R.btn('⏳ Wait · 等', 'lwait', '', 'ghost') + R.btn('⏭ Skip turn · 跳过', 'lskip', '', 'gold') + R.btn('🔁 Lead later · 稍后', 'llater', '', '') + '</div>' : '')
      : '<div class="pz-t"><span aria-hidden="true">👥</span> Need ' + v.minP + ' players · <span lang="zh-Hans">需要' + v.minP + '个人</span></div><div class="pz-s">⏸ Paused · <span lang="zh-Hans">暂停</span></div><div class="row center">' + R.btn('⏹ End the night · 结束', 'endnight', '', 'ghost') + '</div>';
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
    var over = H.pause(v, R) + (v.welcome ? '<div class="welcome-banner pop">👋 ' + v.welcome.map(esc).join(' & ') + ' · <span lang="zh-Hans">欢迎！</span></div>' : '') +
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
      '<div class="ph-sub">' + (v.turns && !me.watcher && !me.pending ? '<span aria-label="' + me.score + ' points">🏆 ' + me.score + '</span>' + (me.rank ? ' · #' + me.rank : '') + ' · ' : '') + '<span aria-label="Room ' + esc(v.code) + '">🔑 ' + esc(v.code) + '</span></div></div>' +
      (me.vip ? '<button type="button" class="btn small ghost ph-menu-btn" data-local="menu" data-v="1">VIP ⚙</button>' : '') + '</div>';
  };

  P.lobby = function (v, R) {
    var me = v.me;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    var connected = ps.filter(function (p) { return p.connected; }).length;
    var h = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') +
      '<div class="ph-big">You\'re in! 👋</div>' + PDR.cue('👀', 'Look up', '看大屏幕', 'ph-task') + '</div>' +
      '<div class="row">' + R.local('👗 My look · 造型', 'edit', '1', 'ghost', ' aria-label="Change my look"') + R.local('✏️ Name · 名字', 'rename', R.ui.rename ? '' : '1', 'ghost', ' aria-label="Change my name"') + '</div>';
    if (R.ui.rename) {
      h += '<form class="card rename-form" data-rename="1"><label class="lbl" for="rename-in">✍️ Your name · 名字</label>' +
        '<input id="rename-in" name="v" data-keep="rename" maxlength="12" value="' + esc(me.name) + '" autocomplete="off" aria-label="Your name">' +
        '<div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        '<div class="row">' + R.local('✕ Cancel · 取消', 'rename', '', 'ghost') + '<button type="submit" class="btn gold">✓ Save · 保存</button></div></form>';
    } else if (R.ui.msg) h += '<div class="form-msg err" role="alert">' + esc(R.ui.msg) + '</div>';
    if (me.vip) {
      h += '<div class="card vip-card"><div class="vip-h">⭐ You\'re the VIP · <span lang="zh-Hans">房主</span></div>' +
        '<div class="muted" aria-label="' + connected + ' here">👥 ' + connected + '</div>' +
        R.btn('▶ Everybody\'s in! · 开始', 'start', '', 'primary wide', connected < v.minP ? ' disabled' : '') +
        (connected < v.minP ? '<div class="muted center">👥 Need ' + v.minP + ' · <span lang="zh-Hans">至少' + v.minP + '人</span></div>' : '') +
        '<div class="menu-sec">🔢 Order · 顺序</div><div class="menu-players">' + ps.map(function (p, i) {
          return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + '</span>' +
            R.btn('↑', 'move', p.id + ':up', 'mini', i === 0 ? ' disabled' : '') + R.btn('↓', 'move', p.id + ':down', 'mini', i === ps.length - 1 ? ' disabled' : '') +
            (p.id !== me.id ? R.btn('×', 'remove', p.id, 'mini danger', ' aria-label="Remove ' + esc(p.name) + '"') : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="menu-sec">🔁 Laps · 几轮</div><div class="chips">' + R.btn('1 lap', 'set', 'laps:1', v.settings.laps === 1 ? 'chip on' : 'chip') + R.btn('2 laps', 'set', 'laps:2', v.settings.laps === 2 ? 'chip on' : 'chip') + '</div>' +
        '</div>';
    } else {
      h += '<div class="card">' + PDR.cue('⏳', 'VIP starts soon', '等房主开始') + '</div>';
    }
    return h;
  };

  P.turn = function (v, R) {
    var me = v.me;
    if (!me.leader) {
      return R.lookUp('🎲 ' + esc(R.leaderName()) + ' is picking a game' + (v.timers.turn ? ' · ⏱️ ' + R.timer(v.timers.turn) : '')) +
        (me.vip ? R.btn('🎲 Spin for ' + esc(R.leaderName()) + ' · 帮忙转', 'spin', '', 'ghost wide') : '');
    }
    var ui = R.ui;
    if (!ui.choosing) {
      return '<div class="ph-center">' + R.mascot('excited', 'mascot sm') + '<div class="ph-big">It\'s your turn! · <span lang="zh-Hans">轮到你了</span></div>' +
        (v.timers.turn ? '<div class="muted" aria-label="Auto-spin">⏱️ ' + R.timer(v.timers.turn) + '</div>' : '') + '</div>' +
        '<div class="stack">' + R.btn('<span class="b-ico" aria-hidden="true">🎲</span> Spin · 随机', 'spin', '', 'primary wide tall') + R.local('<span class="b-ico" aria-hidden="true">👆</span> Choose a game · 选游戏', 'choosing', '1', 'gold wide tall', ' data-browse="1"') + '</div>';
    }
    // Opening this list and tapping a tile send a "browse" act (data-browse), which gives the leader at least
    // another 60 s before the auto-spin. The countdown stays in the sticky foot so it's never a surprise.
    var sel = ui.sel;
    return PDR.cue('👆', 'Choose a game', '选游戏', 'ph-task') + '<div class="game-list">' + (v.choose || []).map(function (g) {
      var card = PD.ruleCards && PD.ruleCards[g.id], tag = card && card.tag;
      var long = fillText(g.blurb.en || '', v.settings) + (g.blurb.zh ? ' · ' + fillText(g.blurb.zh, v.settings) : '');
      return '<button type="button" class="game-item' + (tag ? ' tile' : '') + (sel === g.id ? ' on' : '') + '" data-local="sel" data-browse="1" data-v="' + esc(g.id) + '" style="border-color:' + esc(g.color) + '"' +
        ' title="' + esc(long) + '" aria-label="' + esc(g.name.en + ' ' + (g.name.zh || '') + ': ' + long) + '">' +
        (tag ? '<span class="gi-ico" aria-hidden="true">' + PDR.gameIcon(g.id) + '</span>' : '') +
        '<span class="gi-name">' + esc(g.name.en) + ' <span lang="zh-Hans">' + esc(g.name.zh || '') + '</span></span>' +
        (tag ? '<span class="gi-blurb">' + esc(tag.en) + ' · <span lang="zh-Hans">' + esc(tag.zh) + '</span></span>'
          : '<span class="gi-blurb">' + esc(fillText(g.blurb.en || '', v.settings)) + '</span>' + (g.blurb.zh ? '<span class="gi-blurb zh" lang="zh-Hans">' + esc(fillText(g.blurb.zh, v.settings)) + '</span>' : '')) + '</button>';
    }).join('') + '</div><div class="sticky-foot">' +
      (v.timers.turn ? '<div class="sf-timer muted center" aria-label="Auto-spin">⏱️ ' + R.timer(v.timers.turn) + ' · 自动转</div>' : '') +
      '<div class="row">' + R.local('← Back', 'choosing', '', 'ghost') +
      R.btn('▶ Play · 开始', 'choose', sel || '', 'primary', sel ? '' : ' disabled') + '</div></div>';
  };

  P.rules = function (v, R) {
    var meta = v.rules.game, rr = rulesFor(meta.id, v.settings), me = v.me;
    var role = me.leader ? rr.role.leader : rr.role.others;
    var h = '<div class="ph-game-name" style="border-color:' + esc(meta.color) + '">' + bi(meta.name, 'm') + '</div>';
    var pics = PDR.picCard(meta.id);
    if (me.leader) {
      h += PDR.cue('👑', 'You lead!', '你主持', 'ph-task') +
        (pics ? '<div class="card">' + pics + PDR.more(R.ruleList(ruleLines(rr.short), true)) + '</div>' : '<div class="card">' + R.ruleList(ruleLines(rr.short), true) + '</div>') +
        R.btn('✅ I\'m ready · 准备好了', 'ready', '', 'primary wide tall');
    } else {
      var roleHtml = role ? '<div class="card role"><div class="r-en">' + esc(role.en) + '</div><div class="r-zh" lang="zh-Hans">' + esc(role.zh) + '</div></div>' : '';
      h += (pics ? '<div class="card">' + pics + PDR.more(roleHtml) + '</div>' + R.lookUp('') : roleHtml + R.lookUp(''));
      if (me.vip) h += R.btn('▶ Start now · 开始', 'startnow', '', 'ghost wide');
    }
    return h;
  };

  P.results = function (v, R) {
    var me = v.me, canNext = me.vip || (v.lastResult && v.lastResult.leader === me.id);
    var h = '<div class="ph-result ' + (v.myPts ? 'good' : '') + '"><div class="ph-big" aria-label="' + (v.myPts ? '+' + v.myPts + ' for you!' : 'No points this turn') + '">' + (v.myPts ? '+' + v.myPts + ' 🎉' : '0 🤷') + '</div>' +
      '<div class="muted">' + esc(v.lastResult ? v.lastResult.title : '') + '</div></div>' + R.lookUp('');
    if (me.vip || canNext) h += R.btn('🏆 Scores · 看分数', 'next', '', 'gold wide');
    return h;
  };

  P.board = function (v, R) {
    var me = v.me;
    var nx = v.next ? (v.next.kind === 'turn' ? '<span aria-label="Next">➡️</span> ' + nextAv(v.next, v) + esc(v.next.name) + (v.next.name === me.name ? ' (you!)' : '') : nextLabel(v.next, v)) : '';
    return '<div class="ph-center"><div class="ph-big" aria-label="' + me.score + ' points"><span aria-hidden="true">🏆</span> ' + me.score + '</div><div class="ph-task">#' + (me.rank || '–') + ' · <span lang="zh-Hans">第' + (me.rank || '–') + '名</span></div>' +
      '<div class="muted">' + nx + '</div></div>' + (me.vip || (v.lastResult && v.lastResult.leader === me.id) ? R.btn('▶ Continue · 继续', 'next', '', 'primary wide') : '');
  };

  P.reflect = function (v, R) {
    var me = v.me, r = v.reflect;
    var h = '<div class="card prompt-card">' + R.lantern() + bi(r.prompt, 'm') + '</div>' +
      PDR.cue('🗣️', 'Share out loud', '说出来', 'ph-task') +
      R.btn(r.mine ? '✋ I shared ✓ · 我分享了' : '✋ I shared · 我分享了', 'shared', r.mine ? 'off' : 'on', (r.mine ? 'jade' : 'ghost') + ' wide tall', ' aria-pressed="' + (r.mine ? 'true' : 'false') + '"') +
      (v.timers.reflect ? '<div class="muted center"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.reflect) + '</div>' : '');
    if (me.vip) {
      h += '<div class="card vip-card"><div class="vip-h">⭐ Who shared? · <span lang="zh-Hans">谁分享了</span></div><div class="chips">' +
        v.players.filter(function (p) { return !p.watcher && !p.pending; }).map(function (p) {
          var on = r.shared && r.shared.indexOf(p.id) >= 0;
          return R.btn(R.av(p, 26, { bob: false }) + ' ' + esc(p.name) + (on ? ' ✓' : ''), 'vshare', p.id, on ? 'chip on has-av' : 'chip has-av');
        }).join('') + '</div>' + R.btn('✅ Done · 完成', 'reflectdone', '', 'jade wide', ' aria-label="Done: +1 each who shared"') + '</div>';
    }
    return h;
  };

  P.wish = function (v, R) {
    var me = v.me, w = v.wish;
    var h;
    if (w.done) {
      h = '<div class="ph-center">' + R.lantern() + '<div class="ph-big">' + (w.done === 'wish' ? '🏮 Lit ✓ · <span lang="zh-Hans">点亮了</span>' : '⏭ Skipped · <span lang="zh-Hans">跳过</span>') + '</div>' +
        '<div class="muted" aria-label="' + w.lit + ' of ' + w.total + ' lanterns lit. Look up!">' + w.lit + ' / ' + w.total + ' 🏮 · 👀</div></div>';
    } else {
      h = PDR.cue('🏮', 'Make a wish', '许个愿', 'ph-task') + '<div class="muted" aria-label="One secret wish for 2027. No names are shown.">🤫 No names · <span lang="zh-Hans">不显示名字</span></div>' +
        '<form class="wish-form" data-form="wish"><textarea name="v" data-keep="wish" maxlength="80" rows="4" placeholder="In 2027 I wish…" aria-label="Your wish for 2027"></textarea>' +
        '<div class="count-small"><span data-count-for="wish">0</span> / 80</div><div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        '<div class="row"><button type="button" class="btn ghost" data-act="wish" data-v="">⏭ Skip · 跳过</button><button type="submit" class="btn gold" aria-label="Hang my lantern">🏮 Hang it · 挂上</button></div></form>';
    }
    if (me.vip) h += R.btn('🎈 Float now · 放飞', 'floatnow', '', 'ghost wide');
    return h;
  };

  P.reveal = function (v, R) {
    var m = v.mine;
    if (!m) return R.lookUp('');
    return R.lookUp(m.revealed ? '<b>#' + m.rank + '</b> · 🏆 ' + m.score : '🥁') +
      (v.me.vip ? R.btn('⏭ Reveal next · 下一个', 'next', '', 'gold wide') : '');
  };

  P.winner = function (v, R) {
    var m = v.mine, me = v.me;
    var h = m && m.king
      ? '<div class="ph-center king">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l', { crown: true }) + '<div class="ph-big">👑 You\'re the Dumpling King! · <span lang="zh-Hans">饺子王！</span></div><div class="muted">🏆 ' + m.score + '</div>' + R.mascot('crowned', 'mascot sm') + '</div>'
      : '<div class="ph-center">' + (m ? '<div class="ph-big" aria-label="Number ' + m.rank + ', ' + m.score + ' points">#' + m.rank + ' · 🏆 ' + m.score + '</div>' : '') + R.lookUp('') + '</div>';
    if (me.vip) h += R.btn('🏮 Lantern wall · 许愿灯', 'next', '', 'gold wide');
    return h;
  };

  P.wall = function (v, R) {
    if (!v.me.vip) return R.lookUp('🏮');
    return R.lookUp('') + '<div class="stack">' + R.btn('🔁 Play again · 再来一局', 'again', '', 'gold wide tall', ' aria-label="Play again with the same players"') +
      R.btn('🏠 New lobby · 新房间', 'lobby', '', 'wide') + R.btn('⏹ End the night · 结束', 'end', '', 'ghost wide') + '</div>';
  };

  P.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    if (p.reason === 'leader') {
      if (v.me.leader) return '';
      return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + (v.leader ? R.av(v.leader.id, 28, { bob: false }) + ' ' : '') + '⏳ Waiting for ' + esc(p.name) + ' · <span lang="zh-Hans">等一下</span>' +
        (v.me.vip && p.choices ? '<div class="row">' + R.btn('⏳ Wait · 等', 'lwait', '', 'ghost small') + R.btn('⏭ Skip turn · 跳过', 'lskip', '', 'gold small') + R.btn('🔁 Later · 稍后', 'llater', '', 'small', ' aria-label="Lead later"') + '</div>' : '') + '</div>';
    }
    return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + '⏸ Need ' + v.minP + ' players · <span lang="zh-Hans">需要' + v.minP + '人</span>' + (v.me.vip ? '<div class="row">' + R.btn('⏹ End the night · 结束', 'endnight', '', 'ghost small') + '</div>' : '') + '</div>';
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
    if (me.watcher && v.phase !== 'ended') body = '<div class="ph-center"><div class="ph-big" aria-label="You\'re watching: the room is full or locked">👀 You\'re watching · <span lang="zh-Hans">观众</span></div></div>' + R.lookUp('');
    else if (me.pending && v.phase !== 'lobby') body = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') + '<div class="ph-big">You\'re in!</div>' + PDR.cue('⏭', 'Join next turn', '下一轮加入', 'ph-task') + '</div>' + R.lookUp('');
    else {
      switch (v.phase) {
        case 'lobby': body = P.lobby(v, R); break;
        case 'intro': body = R.lookUp('') + (me.vip ? R.btn('⏭ Skip intro · 跳过', 'skipintro', '', 'ghost wide') : ''); break;
        case 'turn': body = P.turn(v, R); break;
        case 'spin': body = R.lookUp('🎲'); break;
        case 'rules': body = v.rules ? P.rules(v, R) : R.lookUp(''); break;
        case 'game':
          if (v.game && v.game.inGame && v.game.view) {
            var def = PDR.getGame(v.game.meta.id);
            try { body = v.game.view.error ? R.lookUp('') : def.renderPhone(v.game.view, R); } catch (e) { body = R.lookUp(''); }
          } else body = R.lookUp(me.sitting ? '🪑 Sitting out · <span lang="zh-Hans">暂停</span>' : '');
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
