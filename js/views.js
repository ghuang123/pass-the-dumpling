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
    out.play = fillLines(room.play, settings);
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
          ' role="timer" aria-label="' + PD.L('seconds left', '剩余秒数') + '">' + s + '</span>';
      },
      // "Starts by itself" countdown for a step that will start without the leader (forehead / charades ready).
      // At o.warn seconds (default 10) the box flashes with "Starting soon!"; the tickers in hostscreen.js / phone.js
      // toggle the .warn class live, and it is also set here when a render lands inside the warning window.
      readyClock: function (endAt, o) {
        o = o || {};
        if (!endAt) return '';
        var w = o.warn || 10, s = secsLeft(endAt);
        return '<div class="ready-cd' + (o.big ? ' big' : '') + (s <= w && !view.frozenAt ? ' warn' : '') + '" data-warnbox="' + w + '">' +
          '<div class="rc-line" aria-label="' + esc(o.label || PD.L('Starts by itself', '自动开始')) + '"><span class="cue-i sm" aria-hidden="true">⏱️</span> ' + R.timer(endAt, { tick: !!o.tick }) + ' · ' + PD.L('auto start', '自动开始') + '</div>' +
          ('<div class="rc-warn" role="alert" aria-label="' + PD.L('Starting in a few seconds! Get ready!', '马上开始！准备！') + '"><span aria-hidden="true">⚡</span> ' + PD.L('Get ready!', '准备！') + '</div></div>');
      },
      countIn: function (endAt) {
        var s = Math.min(3, secsLeft(endAt)); // a 3-2-1 never shows 4, even with a little clock drift
        return '<span class="rcount" data-end="' + endAt + '" data-count="1"' + (view.frozenAt ? ' data-frozen="1"' : '') + '>' + (s > 0 ? s : PD.L('Go!', '开始！')) + '</span>';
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
        return '<div class="lookup">' + R.mascot('thinking', 'mascot sm') + ('<div class="lookup-t"><span class="cue-i" aria-hidden="true">👀</span> ' + PD.L('Look up', '看大屏幕') + '</div>') +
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
            '<span class="choice-n">' + esc(R.name(id)) + (mine ? PD.L(' <small>(you)</small>', '<small>（你）</small>') : '') + '</span></button>';
        }).join('') + (o.none ? '<button type="button" class="choice none" data-act="g:' + esc(action) + '" data-v="none"><span class="choice-n">' + esc(o.none) + '</span></button>' : '') + '</div>';
      },
      deckGrid: function (decks, action) {
        return '<div class="deck-grid">' + (decks || []).map(function (d) {
          var st = PD.tileStyle ? PD.tileStyle(d.color || '#e23b2e') : '';
          return '<button type="button" class="deck" data-act="g:' + esc(action) + '" data-v="' + esc(d.id) + '" style="' + esc(st) + '">' +
            '<span class="deck-en">' + zhSpan(esc(PD.t(d.name))) + '</span>' + (d.n ? '<span class="deck-n">' + PD.L(d.n + ' words', d.n + '个词') + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      },
      wordList: function (list, buzzer) {
        var rows = (list || []).map(function (r) {
          return '<li class="' + (r.ok ? 'ok' : 'no') + '"><span class="mk">' + (r.ok ? '✓' : '✗') + '</span>' + zhSpan(esc(PD.t(r.w))) + '</li>';
        });
        if (buzzer) rows.push('<li class="no buzz"><span class="mk">✗</span>' + zhSpan(esc(PD.t(buzzer))) + ' <small aria-label="' + PD.L('at the buzzer', '时间到') + '">⏰</small></li>');
        return rows.length ? '<ul class="wlist">' + rows.join('') + '</ul>' : ('<div class="muted center">🤷 ' + PD.L('No words', '没有词') + '</div>');
      },
      // hidden = {people, total} for a game whose points must not name anyone (Most likely): one count chip, no names.
      ptsChips: function (points, hidden) {
        if (hidden) {
          if (!hidden.people) return ('<div class="muted">🤷 ' + PD.L('No points', '没有分') + '</div>');
          var who = hidden.people + (hidden.people === 1 ? ' person' : ' people');
          return '<div class="pts-chips"><span class="pts-chip anon">' + (hidden.total === hidden.people ? PD.L('+1 each for ' + who, hidden.people + '人各+1')
            : PD.L('+' + hidden.total + ' for ' + who, hidden.people + '人共+' + hidden.total)) + '</span></div>';
        }
        var ids = Object.keys(points || {}).filter(function (id) { return points[id]; });
        if (!ids.length) return ('<div class="muted">🤷 ' + PD.L('No points', '没有分') + '</div>');
        ids.sort(function (a, b) { return points[b] - points[a]; });
        return '<div class="pts-chips">' + ids.map(function (id) {
          return '<span class="pts-chip">' + R.av(id, 's', { bob: false, mini: true }) + (points[id] > 0 ? '+' : '') + points[id] + ' ' + esc(R.name(id)) + '</span>';
        }).join('') + '</div>';
      },
      ruleList: function (lines, ordered) {
        if (!lines || !lines.length) return '';
        var tag = ordered ? 'ol' : 'ul';
        return '<' + tag + ' class="rlist">' + lines.map(function (l) {
          return '<li><div class="r-en">' + zhSpan(esc(PD.t(l))) + '</div></li>';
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
        return '<div class="ph-big' + (cls ? ' ' + cls : '') + '" aria-label="' + (n ? PD.L((n > 0 ? '+' : '') + n + ' for you!', '你' + (n > 0 ? '+' : '') + n) : PD.L('No points this time', '这次没有分')) + '">' + (n ? (n > 0 ? '+' : '') + n + ' 🎉' : '0 🤷') + '</div>';
      }
    };
    return R;
  };

  function gameName(meta) { return meta ? zhSpan(esc(PD.t(meta.name))) : ''; }
  // Text in the current language; Chinese gets lang="zh-Hans" (Chinese fonts + screen readers).
  function zhSpan(html) { return PD.lang === 'zh' ? '<span lang="zh-Hans">' + html + '</span>' : html; }
  PDR.zhSpan = zhSpan;

  // ---- word diet (Dec 31): icon-first helpers shared by the shell and the games ----
  PDR.cue = function (icon, en, zh, cls) {
    return '<div class="cue' + (cls ? ' ' + cls : '') + '">' + (icon ? '<span class="cue-i" aria-hidden="true">' + icon + '</span>' : '') +
      '<span class="cue-t"' + (PD.lang === 'zh' && zh ? ' lang="zh-Hans"' : '') + '>' + PD.L(en || '', zh || '') + '</span></div>';
  };
  PDR.more = function (inner, cls) {
    if (!inner) return '';
    return '<details class="more' + (cls ? ' ' + cls : '') + ('"><summary>' + PD.L('More', '详细') + '</summary><div class="more-in">') + inner + '</div></details>';
  };
  PDR.picCard = function (id, cls) {
    var c = PD.ruleCards && PD.ruleCards[id];
    if (!c || !c.pics) return '';
    return '<div class="pic-card' + (cls ? ' ' + cls : '') + '"><ol class="pic-row">' + c.pics.slice(0, 3).map(function (p) {
      return '<li class="pic"><span class="pic-i" aria-hidden="true">' + esc(p.i) + '</span><span class="pic-en">' + zhSpan(esc(PD.t(p))) + '</span></li>';
    }).join('') + '</ol>' + (c.pts ? '<div class="pts-line">' + zhSpan(esc(PD.t(c.pts))) + '</div>' : '') + '</div>';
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
      '<div class="hh-brand">' + R.mascot('happy', 'mascot xs') + ('<div><div class="hh-title">' + PD.L('Pass the Dumpling', '传饺子') + '</div>') +
      (v.turns && ['lobby', 'ended'].indexOf(v.phase) < 0 ? '<div class="hh-sub" aria-label="' + PD.L('Turn ' + Math.max(1, v.turn) + ' of ' + v.turns, '第' + Math.max(1, v.turn) + '轮，共' + v.turns + '轮') + '"><span aria-hidden="true">🎲</span> ' + Math.max(1, v.turn) + ' / ' + v.turns + '</div>' : ('<div class="hh-sub">' + PD.L('Game room', '游戏室') + '</div>')) + '</div></div>' +
      (v.phase !== 'lobby' ? '<div class="hh-strip' + (act.length > 8 ? ' many' : '') + '">' + act.map(function (p) {
        return '<span class="hh-p' + (p.connected ? '' : ' off') + (p.sitting ? ' sit' : '') + (v.leader && v.leader.id === p.id ? ' lead' : '') + '" title="' + esc(p.name) + '">' +
          R.av(p, 's', { bob: false, mini: true }) + '<span class="hh-pn">' + esc(p.name) + '</span>' + (v.turns ? '<span class="hh-ps">' + p.score + '</span>' : '') + '</span>';
      }).join('') + '</div>' : '<div class="spacer"></div>') +
      (v.phase !== 'lobby' && v.phase !== 'ended' ? '<div class="hh-join">' + (j.qr || '') + ('<div><div class="hh-code-l">' + PD.L('Join', '加入') + '</div><div class="hh-code">') + esc(v.code) + '</div>' + (j.short ? '<div class="hh-url">' + esc(j.short) + '</div>' : '') + '</div></div>' : '') +
      PD.langPill('hh-lang') +
      '<button type="button" class="fs-btn' + (v.phase === 'lobby' ? '' : ' compact') + ('" data-local="fullscreen" data-v="1" aria-label="' + PD.L('Full screen', '全屏') + '" title="' + PD.L('Full screen', '全屏') + '"><span class="fs-ico">⛶</span><span class="fs-off"> ' + PD.L('Full screen', '全屏') + '</span><span class="fs-on"> ' + PD.L('Exit full screen', '退出全屏') + '</span></button>') +
      ('<button type="button" class="gear" data-local="menu" data-v="1" aria-label="' + PD.L('Host controls', '主持设置') + '">⚙</button>') +
      '</div>';
  };

  H.lobby = function (v, R) {
    var j = R.join || {};
    var ps = v.players.filter(function (p) { return !p.watcher; });
    var watchers = v.players.filter(function (p) { return p.watcher; }).length;
    var connected = ps.filter(function (p) { return p.connected; }).length;
    var vip = R.player(v.vip);
    var joining = Math.max(0, Math.min(v.joining || 0, v.maxP - ps.length));
    return '<div class="lobby">' +
      '<div class="lobby-join card">' +
      PDR.cue('📷', 'Scan', '扫一扫', 'lj-step') +
      '<div class="lj-qr">' + (j.qrBig || '') + '</div>' +
      '<div class="lj-or" aria-label="' + PD.L('or open ' + esc(j.short || '') + ' and type the code', '或打开 ' + esc(j.short || '') + ' 输入房间号') + '">' + PD.L('or', '或') + ' 🔗 <b class="lj-url">' + esc(j.short || '') + '</b> + 🔑</div>' +
      ('<div class="lj-code" aria-label="' + PD.L('Room code', '房间号') + '">') + esc(v.code).split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>' +
      PDR.cue('✍️', 'Your name', '名字', 'lj-help') +
      '</div>' +
      '<div class="lobby-side">' +
      ('<div class="ls-head"><div class="title"><span aria-hidden="true">👋</span> ' + PD.L('Who\'s here', '谁来了') + '</div><div class="ls-count" aria-label="') + PD.L(ps.length + ' of ' + v.maxP, ps.length + '/' + v.maxP + '人') + '">' + ps.length + ' / ' + v.maxP + '</div></div>' +
      (ps.length || joining ? '<div class="lobby-avs' + (ps.length + joining > 8 ? ' many' : '') + '">' + ps.map(function (p, i) {
        return '<div class="lobby-av pop' + (p.connected ? '' : ' off') + '">' + R.av(p, 'm') + '<div class="la-n"><span class="seat">' + (i + 1) + '</span>' + esc(p.name) + '</div>' +
          (p.id === v.vip ? '<div class="badge vip">' + PD.L('VIP', '房主') + '</div>' : '') + (p.connected ? '' : ('<div class="badge off" aria-label="' + PD.L('reconnecting', '重连中') + '">📶…</div>')) + '</div>';
      }).join('') + new Array(joining + 1).join('<div class="lobby-av joining" aria-label="' + PD.L('Someone is getting ready on their phone', '有人正在手机上准备') + '"><div class="lj-ghost" aria-hidden="true">✍️</div><div class="la-n">' + PD.L('Getting ready…', '准备中…') + '</div></div>') +
      '</div>' : '<div class="lobby-empty">' + R.mascot('happy', 'mascot') + PDR.cue('📱', 'Waiting…', '等人') + '</div>') +
      (watchers ? '<div class="muted" aria-label="' + PD.L(watchers + ' watching', watchers + '人在看') + '">+ ' + watchers + ' 👀</div>' : '') +
      '<div class="ls-foot">' +
      (connected < v.minP ? '<div class="need"><span aria-hidden="true">👥</span> ' + PD.L('Need ' + v.minP, '至少' + v.minP + '人') + '</div>'+
          '<div class="need-hint">📱 ' + (vip ? PD.L('⭐ ' + esc(vip.name) + ' is the VIP and taps Start on their phone', '⭐ 房主' + esc(vip.name) + '在手机上点开始')
            : PD.L('The first phone in is the ⭐ VIP and taps Start on their phone', '第一个加入的是⭐房主，在手机上点开始')) + '</div>'
        : '<div class="need ok">' + (vip ? '⭐ ' + PD.L(esc(vip.name) + ' starts', '由' + esc(vip.name) + '开始') : ('✅ ' + PD.L('Ready!', '好了'))) + '</div>' + R.btn(('▶ ' + PD.L('Everybody\'s in!', '开始')), 'start', '', 'primary')) +
      '<div class="muted" aria-label="' + PD.L(v.settings.laps + ' lap' + (v.settings.laps > 1 ? 's' : '') + ', about ' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + ' minutes, timers ' + esc(v.settings.timers) + (v.settings.locked ? ', room locked' : ''),
        v.settings.laps + '轮，约' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + '分钟，' + (v.settings.timers === 'extended' ? '加时' : '正常计时') + (v.settings.locked ? '，房间已锁' : '')) + '">🔁 ' + v.settings.laps + ' · ⏱️ ~' + (Math.max(ps.length, v.minP) * v.settings.laps * 2 + 5) + PD.L(' min', '分钟') + (v.settings.timers === 'extended' ? ' · ⏳ +50%' : '') + (v.settings.locked ? ' · 🔒' : '') + '</div>' +
      '</div></div></div>';
  };

  H.intro = function (v, R) {
    var ov = (PD.roomRules && PD.roomRules.overview) || {};
    return '<div class="intro center-col">' + R.mascot('happy', 'mascot') +
      (('<div class="h-title" aria-label="' + PD.L('Here\'s how tonight works', '今晚怎么玩') + '"><span aria-hidden="true">🥟</span> ') + PD.L('Tonight', '今晚怎么玩') + '</div>') +
      (PDR.picCard('overview') ? '<div class="card big-rules pics">' + PDR.picCard('overview', 'big') + PDR.more(R.ruleList(ruleLines(ov.steps), true)) + '</div>'
        : '<div class="card big-rules">' + R.ruleList(ruleLines(ov.steps), true) + '</div>') +
      '<div class="h-line"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.intro) + ' ' + R.btn(('⏭ ' + PD.L('Skip', '跳过')), 'skipintro', '', 'ghost small') + '</div></div>';
  };

  H.turn = function (v, R) {
    var L = v.leader;
    return '<div class="turn center-col">' + (L ? R.av(L.id, 'l') : '') +
      '<div class="h-kicker" aria-label="' + PD.L('Turn ' + v.turn + ' of ' + v.turns, '第' + v.turn + '轮，共' + v.turns + '轮') + '"><span aria-hidden="true">🎲</span> ' + v.turn + ' / ' + v.turns + '</div>' +
      '<div class="h-title">' + PD.L(esc(L ? L.name : '') + '\'s turn!', '轮到' + esc(L ? L.name : '') + '了') + '</div>' +
      PDR.cue('📱', 'Spin or choose', '转或选', 'h-line') +
      '<div class="h-line muted">' + R.btn(('🎲 ' + PD.L('Spin', '转')), 'spin', '', 'ghost small', (' aria-label="' + PD.L('Spin for them', '帮忙转') + '"')) + '</div>' +
      '<div class="game-dots">' + v.games.filter(function (g) { return v.eligible.indexOf(g.id) >= 0; }).map(function (g) {
        return R.btn('<span aria-hidden="true">' + PDR.gameIcon(g.id) + '</span> ' + zhSpan(esc(PD.t(g.name))), 'choose', g.id, 'game-chip',
          ' style="' + esc(PD.tileStyle ? PD.tileStyle(g.color) : '') + '" title="' + esc(PD.L('Play ', '玩') + PD.t(g.name)) + '"');
      }).join('') + '</div>' +
      '<div class="muted small-note">' + PD.L('Tap a game here to pick it', '点这里的游戏也可以直接选') + '</div></div>';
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
    return ('<div class="spin center-col"><div class="h-title"><span aria-hidden="true">🎲</span> ' + PD.L('Spinning…', '转一转') + '</div>') +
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
    var steps = ('<section class="card rs steps"><div class="rs-h">' + PD.L('How it goes', '怎么玩') + '</div>') + R.ruleList(ruleLines(rr.steps), true) + '</section>';
    var page1 = '<div class="rh-page p1">' + steps +
      (short ? '' : ('<section class="card rs points"><div class="rs-h">' + PD.L('Points', '得分') + '</div>') + R.ruleList(ruleLines(rr.points)) + '</section>') + '</div>';
    var page2 = short ? '' : '<div class="rh-page p2"><div class="rh-side">' +
      ('<section class="card rs dont"><div class="rs-h">' + PD.L('Not allowed', '不可以') + '</div>') + R.ruleList(ruleLines(rr.dont).slice(0, 4)) + '</section>' +
      (rr.win ? ('<section class="card rs win"><div class="rs-h">' + PD.L('How to win', '怎么赢') + '</div>') + R.ruleList(ruleLines(rr.win).slice(0, 2)) + '</section>' : '') +
      '</div>' +
      (rr.edge ? ('<section class="card rs edge"><div class="rs-h">' + PD.L('What if…', '如果……怎么办') + '</div>') + R.ruleList(ruleLines(rr.edge).slice(0, 4)) + '</section>' : '') +
      '</div>';
    var pics = PDR.picCard(meta.id, 'big');
    // Example round: a 4-beat story of people playing one turn. Shown open (not behind More) on the full card.
    var play = !short && rr.play && rr.play.length ? ('<section class="card rs play"><div class="rs-h">▶ ' + PD.L('Example round', '玩法示例') + '</div>') + R.ruleList(ruleLines(rr.play), true) + '</section>' : '';
    var full = (rr.intro && !short ? '<div class="rh-intro">' + R.ruleList(ruleLines(rr.intro).slice(0, 1)) + '</div>' : '') + page1 + page2;
    return '<div class="rules-host' + (short ? ' short' : ' paged') + (flipped ? ' flip' : '') + '"' + (pics ? ' data-pics="1"' : '') + (flipAt ? ' data-flip-at="' + flipAt + '"' : '') + '>' +
      '<div class="rh-top"><div class="rh-swatch" style="background:' + esc(meta.color) + '"></div><div class="rh-name">' + bi(meta.name, 'xl') + '</div>' +
      (short || pics ? '' : '<div class="rh-pages" aria-hidden="true"><b class="d1"></b><b class="d2"></b></div>') +
      ('<div class="rh-lead" aria-label="' + PD.L('Leader: ', '主持人：')) + esc(R.leaderName()) + '"><span aria-hidden="true">👑</span> ' + esc(R.leaderName()) + '</div></div>' +
      (pics ? pics + play + PDR.more(full, 'rh-more') : play + full) +
      ('<div class="rh-foot" aria-label="' + PD.L('Starting soon, or the leader taps I\'m ready', '马上开始，或主持人点“准备好了”') + '"><span aria-hidden="true">⏱️</span> ') + R.timer(v.timers.rules, { tick: true }) + ' ' + R.btn(('▶ ' + PD.L('Start', '开始')), 'startnow', '', 'primary small') + '</div>' +
      '</div>';
  };

  H.game = function (v, R) {
    var meta = v.game.meta, def = PDR.getGame(meta.id), body = '';
    if (v.game.view && v.game.view.error) body = ('<div class="card">' + PD.L('This game had a problem drawing. Points are safe.', '这个游戏显示出错了，分数都还在。') + '</div>');
    else { try { body = def.renderHost(v.game.view, R); } catch (e) { body = ('<div class="card">' + PD.L('This game had a problem drawing. Points are safe.', '这个游戏显示出错了，分数都还在。') + '</div>'); } }
    return '<div class="game-host"><div class="gh-top"><span class="gh-name" style="border-color:' + esc(meta.color) + '"><span aria-hidden="true">' + PDR.gameIcon(meta.id) + '</span> ' + gameName(meta) + '</span>' +
      '<span class="gh-lead" aria-label="' + PD.L(esc(R.leaderName()) + ' leads', esc(R.leaderName()) + '主持') + '">' + R.av(v.leader ? v.leader.id : '', 's', { bob: false, mini: true }) + '<span aria-hidden="true">👑</span> ' + esc(R.leaderName()) + '</span>' +
      '<span class="spacer"></span>' + R.ptsChips(v.game.points, v.game.hidden) + '</div>' + body + '</div>';
  };

  H.results = function (v, R) {
    var r = v.lastResult || { title: PD.L('Round over', '这轮结束'), lines: [], points: {} };
    var meta = null;
    v.games.forEach(function (g) { if (g.id === r.game) meta = g; });
    return '<div class="results center-col">' + R.mascot(r.skipped ? 'happy' : 'celebrate', 'mascot sm') +
      '<div class="h-title">' + esc(PD.t(r.title)) + '</div>' + (meta ? '<div class="h-line muted">' + gameName(meta) + '</div>' : '') +
      (r.skipped ? (('<div class="h-line" aria-label="' + PD.L('Skipped. Points already earned are kept.', '跳过了，已得的分保留。') + '">⏭ ') + PD.L('Skipped', '跳过') + '</div>') : '') +
      (r.lines.length ? '<ul class="list big' + (r.lines.length > 5 ? ' long' : '') + '">' + r.lines.map(function (l) { return '<li>' + (l.pts ? '<span class="pts">' + esc(PD.t(l.pts)) + '</span>' : '') + esc(PD.t(l.text)) + '</li>'; }).join('') + '</ul>' : '') +
      ('<div class="h-sub"><span aria-hidden="true">🏆</span> ' + PD.L('Points', '得分') + '</div>') + R.ptsChips(r.points, r.hidden) +
      (r.hidden && r.hidden.people ? PDR.cue('📱', 'Check your phone', '看手机', 'h-line muted') : '') +
      '<div class="h-line muted"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.auto) + ' ' + R.btn(('⏭ ' + PD.L('Next', '下一步')), 'next', '', 'ghost small') + '</div></div>';
  };

  // The board's "next" only carries a name: show that player's figurine when exactly one player has it.
  function nextAv(n, v) {
    if (!n || !n.name || !v || !v.players || !PD.avatarHTML) return '';
    var m = v.players.filter(function (p) { return p.name === n.name; });
    return m.length === 1 ? '<span class="av-inline">' + PD.avatarHTML(m[0], 28, { bob: false }) + '</span> ' : '';
  }
  function nextLabel(n, v) {
    if (!n) return '';
    if (n.kind === 'reflect') return (('<span aria-label="' + PD.L('Next', '下一步') + '">➡️</span> 🏮 ') + PD.L('New Year', '新年回顾'));
    if (n.kind === 'wish') return (('<span aria-label="' + PD.L('Next', '下一步') + '">➡️</span> 🏮 ') + PD.L('Wishes', '许愿灯'));
    return ('<span aria-label="' + PD.L('Next', '下一步') + '">➡️</span> ') + nextAv(n, v) + esc(n.name);
  }

  H.board = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; }).slice().sort(function (a, b) { return b.score - a.score; });
    var top = ps.length ? ps[0].score : 0, max = Math.max(1, top);
    var last = (v.lastResult && v.lastResult.points) || {};
    var hid = v.lastResult && v.lastResult.hidden;
    return ('<div class="board-host"><div class="h-title"><span aria-hidden="true">🏆</span> ' + PD.L('Scoreboard', '积分榜') + '</div>') +
      (hid && hid.people ? '<div class="h-line muted" aria-label="' + PD.L('Last turn\'s points are secret: ' + hid.people + (hid.people === 1 ? ' person' : ' people') + ' scored.', '上一轮得分保密：' + hid.people + '人得分') + '"><span aria-hidden="true">🤫</span> ' + PD.L(hid.people + ' scored', hid.people + '人得分') + '</div>' : '') +
      '<div class="board' + (ps.length > 8 ? ' many' : '') + '">' + ps.map(function (p) {
      var d = +last[p.id] || 0, lead = top > 0 && p.score === top;
      return '<div class="bar-row' + (lead ? ' top1' : '') + '"><div class="b-who">' + R.av(p, 's', { crown: lead, bob: false }) + '<span>' + esc(p.name) + '</span>' +
        (d ? '<span class="delta">+' + d + '</span>' : '') + '</div><div class="b-track"><div class="b-fill" style="width:' + Math.round(100 * p.score / max) + '%"></div></div>' +
        '<div class="b-tot">' + p.score + '</div></div>';
    }).join('') + '</div><div class="h-line">' + nextLabel(v.next, v) + ' · ⏱️ ' + R.timer(v.timers.auto) + ' ' + R.btn(('▶ ' + PD.L('Go', '继续')), 'next', '', 'ghost small') + '</div></div>';
  };

  H.reflect = function (v, R) {
    var ps = v.players.filter(function (p) { return !p.watcher && !p.pending; });
    return '<div class="reflect-host center-col">' + R.lantern() + ('<div class="h-kicker">' + PD.L('New Year reflection', '新年回顾') + '</div>') +
      '<div class="card prompt-card">' + bi(v.reflect.prompt, 'xl') + '</div>' +
      PDR.cue('🗣️', 'Share out loud · ✋ +1', '轮流分享', 'h-line') +
      '<div class="av-row">' + ps.map(function (p) {
        var on = v.reflect.shared.indexOf(p.id) >= 0;
        return '<div class="av-tick' + (on ? ' done' : '') + '">' + R.av(p, 'm') + '<span class="av-n">' + esc(p.name) + '</span><span class="tick">' + (on ? '✓' : '') + '</span></div>';
      }).join('') + '</div>' + R.btn(('✅ ' + PD.L('Done', '完成')), 'reflectdone', '', 'jade', (' aria-label="' + PD.L('Done: +1 each who shared', '完成：分享的人各+1') + '"')) +
      (v.timers.reflect ? ('<div class="h-line muted"><span aria-label="' + PD.L('Moves on by itself in', '自动继续') + '">⏱️</span> ') + R.timer(v.timers.reflect) + '</div>' : '') + '</div>';
  };

  H.wish = function (v, R) {
    var lit = v.wish.lit, total = Math.max(v.wish.total, v.wish.done);
    var ls = '';
    for (var i = 0; i < total; i++) ls += '<div class="wl' + (i < lit ? ' lit pop' : '') + '">' + LANTERN + '</div>';
    return ('<div class="wish-host center-col"><div class="h-title"><span aria-hidden="true">🏮</span> ' + PD.L('Lantern wishes', '许愿灯') + '</div>') +
      PDR.cue('✍️', 'Write a secret wish', '写个心愿', 'h-line') +
      '<div class="lantern-row">' + ls + '</div>' +
      '<div class="h-big" aria-label="' + PD.L(lit + ' of ' + total + ' lanterns lit', '已点亮' + lit + '/' + total + '盏灯笼') + '">' + lit + ' / ' + total + ' 🏮</div>' +
      '<div class="h-line muted"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.wish) + ' ' + R.btn(('🎈 ' + PD.L('Float now', '放飞')), 'floatnow', '', 'ghost small') + '</div></div>';
  };

  H.reveal = function (v, R) {
    var N = v.final.length, shown = Math.min(v.revealIdx, N - 1);
    return ('<div class="reveal-host"><div class="h-title"><span aria-hidden="true">🏆</span> ' + PD.L('Final scores', '最后得分') + '</div>') +
      '<div class="reveal-list' + (N > 7 ? ' many' : '') + '">' + v.final.map(function (x, i) {
        var on = i >= N - shown;
        if (!on) return '<div class="reveal-row hidden-row"><span class="rank">' + (i + 1) + '</span><span class="rname">? ? ?</span></div>';
        return '<div class="reveal-row' + (i === N - shown ? ' pop' : '') + '"><span class="rank">' + x.rank + '</span>' + R.av(x, 's', { bob: false }) +
          '<span class="rname">' + esc(x.name) + '</span><span class="rpts">' + x.score + '</span></div>';
      }).join('') + '</div><div class="h-line"><span aria-hidden="true">🥁</span> ' + R.btn(shown >= N - 1 ? ('👑 ' + PD.L('Reveal!', '揭晓')) : ('⏭ ' + PD.L('Next', '下一个')), 'next', '', 'gold small', shown >= N - 1 ? (' aria-label="' + PD.L('Reveal the Dumpling King', '揭晓饺子王') + '"') : (' aria-label="' + PD.L('Reveal next', '揭晓下一个') + '"')) + '</div></div>';
  };

  H.winner = function (v, R) {
    var f = v.final, top = f.length ? f[0].score : 0;
    var kings = f.filter(function (x) { return x.score === top; });
    function pod(x, cls) {
      if (!x) return '<div class="pod ' + cls + '"></div>';
      return '<div class="pod ' + cls + '">' + R.av(x, 'm', { crown: x.rank === 1 }) + '<div class="pname">' + esc(x.name) + '</div><div class="pblock"><span class="place">' + x.rank + '</span><span class="ppts">' + x.score + PD.L(' pts', '分') + '</span></div></div>';
    }
    return '<div class="winner-host center-col" data-confetti="1"><div class="win-avs">' + kings.map(function (x) { return R.av(x, kings.length === 1 ? 'xl' : 'l', { crown: true, label: true }); }).join('') + R.mascot('crowned', 'mascot sm win-mascot') + '</div>' +
      (kings.length > 1 ? ('<div class="h-kicker">🤝 ' + PD.L('Tie!', '平手') + '</div>') : '') +
      '<div class="winner-name">' + kings.map(function (x) { return esc(x.name); }).join(' & ') + '</div>' +
      ('<div class="winner-title">' + PD.L('Dumpling King', '饺子王') + '</div>') +
      '<div class="h-big" aria-label="' + PD.L(top + ' points', top + '分') + '"><span aria-hidden="true">🏆</span> ' + top + '</div>' +
      '<div class="podium">' + pod(f[1], 'p2') + pod(f[0], 'p1') + pod(f[2], 'p3') + '</div>' +
      R.btn(('🏮 ' + PD.L('Lantern wall', '许愿灯')), 'next', '', 'gold small') + '</div>';
  };

  H.wall = function (v, R) {
    var list = v.wishes && v.wishes.length ? v.wishes : [PD.L('Happy 2027!', '新年快乐'), PD.L('Good fortune', '福'), PD.L('Peace', '平安')];
    var floats = list.map(function (w, i) {
      var f = list.length === 1 ? 0.5 : ((i * 0.618) % 1);
      return '<div class="lantern-w float" style="left:calc((100% - 160px) * ' + f.toFixed(3) + ');animation-duration:' + (16 + (i % 3) * 3) + 's;animation-delay:' + (i * 16 / Math.max(1, list.length)).toFixed(2) + 's">' +
        '<div class="cap"></div><div class="lbody">' + esc(w) + '</div><div class="tassel"></div></div>';
    }).join('');
    return ('<div class="wall-host"><div class="h-title"><span aria-hidden="true">🏮</span> ' + PD.L('Lantern wall', '许愿灯') + '</div>') + (v.wishes && v.wishes.length ? '<div class="h-line muted" aria-label="' + PD.L(v.wishes.length + ' wishes for 2027', v.wishes.length + '个2027心愿') + '">🏮 × ' + v.wishes.length + '</div>' : '') +
      '<div class="sky">' + floats + '</div><div class="row center">' + R.btn(('🔁 ' + PD.L('Play again', '再来一局')), 'again', '', 'gold') + R.btn(('🏠 ' + PD.L('New lobby', '新房间')), 'lobby', '', '') + R.btn(('⏹ ' + PD.L('End', '结束')), 'end', '', 'ghost') + '</div></div>';
  };

  H.ended = function () {
    return '<div class="center-col ended">' + (PD.mascot ? PD.mascot('celebrate', 'mascot') : '') + '<div class="h-title">' + PD.L('Thanks for playing!', '新年快乐！') + '</div>' +
      PDR.cue('🔒', 'Room closed', '房间已关', 'h-line') +
      ('<button type="button" class="btn primary" data-local="newroom" data-v="1">🏠 ' + PD.L('New room', '新房间') + '</button></div>');
  };

  H.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    var body = p.reason === 'leader'
      ? (v.leader ? '<div class="pz-av">' + R.av(v.leader.id, 'm', { bob: false }) + '</div>' : '') + '<div class="pz-t"><span aria-hidden="true">⏳</span> ' + PD.L('Waiting for ' + esc(p.name), '等' + esc(p.name) + '的手机') + '</div><div class="pz-s" aria-label="' + PD.L('Timers are paused', '计时暂停') + '">⏸ ' + PD.L('Paused', '暂停') + '</div>' +
        (p.choices ? '<div class="row center">' + R.btn(('⏳ ' + PD.L('Wait', '等')), 'lwait', '', 'ghost') + R.btn(('⏭ ' + PD.L('Skip turn', '跳过')), 'lskip', '', 'gold') + R.btn(('🔁 ' + PD.L('Lead later', '稍后')), 'llater', '', '') + '</div>' : '')
      : '<div class="pz-t"><span aria-hidden="true">👥</span> ' + PD.L('Need ' + v.minP + ' players', '需要' + v.minP + '个人') + '</div><div class="pz-s">⏸ ' + PD.L('Paused', '暂停') + '</div><div class="row center">' + R.btn(('⏹ ' + PD.L('End the night', '结束')), 'endnight', '', 'ghost') + '</div>';
    return '<div class="pause-banner" role="status">' + R.mascot('sleepy', 'mascot xs') + body + '</div>';
  };

  H.menu = function (v, R) {
    var s = v.settings, n = v.phase;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    function opt(label, val, on) { return R.btn(label, 'set', val, on ? 'chip on' : 'chip'); }
    return ('<div class="menu-sheet host-menu" role="dialog" aria-label="' + PD.L('Host controls', '主持设置') + '"><div class="menu-card">') +
      ('<div class="menu-top"><div class="title">' + PD.L('Host controls', '主持设置') + '</div>') + R.local(PD.L('Close', '关闭'), 'menu', '', 'ghost small') + '</div>' +
      (n === 'game' || n === 'turn' || n === 'spin' || n === 'rules' ? R.btn(PD.L('Skip this game', '跳过这个游戏'), 'skipgame', '', 'gold wide') : '') +
      (v.turns && ['lobby', 'wish', 'reveal', 'winner', 'wall', 'ended'].indexOf(n) < 0 ? R.btn(PD.L('End the night now (go to wishes)', '现在结束（去许愿）'), 'endnight', '', 'ghost wide') : '') +
      ('<div class="menu-sec">' + PD.L('Settings', '设置') + '</div>') +
      (n === 'lobby' ? '<div class="chips">' + opt(PD.L('1 lap', '1轮'), 'laps:1', s.laps === 1) + opt(PD.L('2 laps', '2轮'), 'laps:2', s.laps === 2) + '</div>' : '') +
      '<div class="chips">' + opt(PD.L('Timers normal', '正常计时'), 'timers:normal', s.timers === 'normal') + opt(PD.L('Extended +50%', '加时 +50%'), 'timers:extended', s.timers === 'extended') + '</div>' +
      '<div class="chips">' + opt(PD.L('Forehead 60 s', '额头猜词 60秒'), 'fh:60', s.foreheadSecs === 60) + opt(PD.L('Forehead 90 s', '额头猜词 90秒'), 'fh:90', s.foreheadSecs === 90) + '</div>' +
      '<div class="chips">' + opt(s.locked ? PD.L('Room locked 🔒', '房间已锁 🔒') : PD.L('Lock room', '锁房间'), s.locked ? 'lock:off' : 'lock:on', s.locked) + opt(s.sound ? PD.L('Sound on', '声音开') : PD.L('Sound off', '声音关'), s.sound ? 'sound:off' : 'sound:on', s.sound) + '</div>' +
      '<div class="menu-sec">' + PD.L('Players', '玩家') + (n === 'lobby' ? PD.L(' (order = turn order)', '（顺序 = 轮流顺序）') : '') + '</div>' +
      '<div class="menu-players">' + ps.map(function (p, i) {
        return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + (p.connected ? '' : (' <small>' + PD.L('(offline)', '（离线）') + '</small>')) + (p.pending ? (' <small>' + PD.L('(joins next turn)', '（下一轮加入）') + '</small>') : '') + '</span>' +
          (n === 'lobby' ? R.btn('↑', 'move', p.id + ':up', 'mini', i === 0 ? ' disabled' : '') + R.btn('↓', 'move', p.id + ':down', 'mini', i === ps.length - 1 ? ' disabled' : '') + R.btn('×', 'remove', p.id, 'mini danger', ' aria-label="' + PD.L('Remove ' + esc(p.name), '移除' + esc(p.name)) + '"')
            : R.btn(p.sitting ? PD.L('Back in', '回来') : PD.L('Sit out', '暂停参加'), 'sit', p.id, 'mini')) + '</div>';
      }).join('') + '</div>' +
      (n === 'lobby' || n === 'wall' || n === 'winner' ? R.btn(PD.L('Close the room', '关闭房间'), 'end', '', 'ghost wide danger') : '') +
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
    var over = H.pause(v, R) + (v.welcome ? '<div class="welcome-banner pop">👋 ' + v.welcome.map(esc).join(' & ') + ' · ' + PD.L('welcome!', '欢迎！') + '</div>' : '') +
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
      '<div class="ph-me"><div class="ph-name">' + esc(me.name) + (me.vip ? ' <span class="badge vip">' + PD.L('VIP', '房主') + '</span>' : '') + '</div>' +
      '<div class="ph-sub">' + (v.turns && !me.watcher && !me.pending ? '<span aria-label="' + PD.L(me.score + ' points', me.score + '分') + '">🏆 ' + me.score + '</span>' + (me.rank ? ' · #' + me.rank : '') + ' · ' : '') + '<span aria-label="' + PD.L('Room ', '房间') + esc(v.code) + '">🔑 ' + esc(v.code) + '</span></div></div>' +
      PD.langPill('ph-lang') +
      (me.vip ? '<button type="button" class="btn small ghost ph-menu-btn" data-local="menu" data-v="1">' + PD.L('VIP', '房主') + ' ⚙</button>' : '') + '</div>';
  };

  P.lobby = function (v, R) {
    var me = v.me;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    var connected = ps.filter(function (p) { return p.connected; }).length;
    var h = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') +
      ('<div class="ph-big">' + PD.L('You\'re in! 👋', '你进来了！👋') + '</div>') + PDR.cue('👀', 'Look up', '看大屏幕', 'ph-task') + '</div>' +
      '<div class="row">' + R.local(('👗 ' + PD.L('My look', '造型')), 'edit', '1', 'ghost', (' aria-label="' + PD.L('Change my look', '换造型') + '"')) + R.local(('✏️ ' + PD.L('Name', '名字')), 'rename', R.ui.rename ? '' : '1', 'ghost', (' aria-label="' + PD.L('Change my name', '改名字') + '"')) + '</div>';
    if (R.ui.rename) {
      h += ('<form class="card rename-form" data-rename="1"><label class="lbl" for="rename-in">✍️ ' + PD.L('Your name', '名字') + '</label>') +
        '<input id="rename-in" name="v" data-keep="rename" maxlength="12" value="' + esc(me.name) + ('" autocomplete="off" aria-label="' + PD.L('Your name', '你的名字') + '">') +
        '<div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        '<div class="row">' + R.local(('✕ ' + PD.L('Cancel', '取消')), 'rename', '', 'ghost') + ('<button type="submit" class="btn gold">✓ ' + PD.L('Save', '保存') + '</button></div></form>');
    } else if (R.ui.msg) h += '<div class="form-msg err" role="alert">' + esc(R.ui.msg) + '</div>';
    if (me.vip) {
      h += ('<div class="card vip-card"><div class="vip-h">⭐ ' + PD.L('You\'re the VIP', '你是房主') + '</div>') +
        '<div class="muted" aria-label="' + PD.L(connected + ' here', connected + '人在') + '">👥 ' + connected + '</div>' +
        R.btn(('▶ ' + PD.L('Everybody\'s in!', '开始')), 'start', '', 'primary wide', connected < v.minP ? ' disabled' : '') +
        (connected < v.minP ? '<div class="muted center">👥 ' + PD.L('Need ' + v.minP, '至少' + v.minP + '人') + '</div>' : '') +
        ('<div class="menu-sec">🔢 ' + PD.L('Order', '顺序') + '</div><div class="menu-players">') + ps.map(function (p, i) {
          return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + '</span>' +
            R.btn('↑', 'move', p.id + ':up', 'mini', i === 0 ? ' disabled' : '') + R.btn('↓', 'move', p.id + ':down', 'mini', i === ps.length - 1 ? ' disabled' : '') +
            (p.id !== me.id ? R.btn('×', 'remove', p.id, 'mini danger', ' aria-label="' + PD.L('Remove ' + esc(p.name), '移除' + esc(p.name)) + '"') : '') + '</div>';
        }).join('') + '</div>' +
        ('<div class="menu-sec">🔁 ' + PD.L('Laps', '几轮') + '</div><div class="chips">') + R.btn(PD.L('1 lap', '1轮'), 'set', 'laps:1', v.settings.laps === 1 ? 'chip on' : 'chip') + R.btn(PD.L('2 laps', '2轮'), 'set', 'laps:2', v.settings.laps === 2 ? 'chip on' : 'chip') + '</div>' +
        '</div>';
    } else {
      h += '<div class="card">' + PDR.cue('⏳', 'VIP starts soon', '等房主开始') + '</div>';
    }
    return h;
  };

  P.turn = function (v, R) {
    var me = v.me;
    var ui = R.ui;
    if (!me.leader && !(me.vip && ui.choosing)) {
      return R.lookUp('🎲 ' + PD.L(esc(R.leaderName()) + ' is picking a game', esc(R.leaderName()) + '在选游戏') + (v.timers.turn ? ' · ⏱️ ' + R.timer(v.timers.turn) : '')) +
        (me.vip ? '<div class="stack">' + R.btn('🎲 ' + PD.L('Spin for ' + esc(R.leaderName()), '帮' + esc(R.leaderName()) + '转'), 'spin', '', 'ghost wide') +
          R.local('👆 ' + PD.L('Pick for ' + esc(R.leaderName()), '帮' + esc(R.leaderName()) + '选'), 'choosing', '1', 'gold wide') + '</div>' : '');
    }
    if (!ui.choosing) {
      return '<div class="ph-center">' + R.mascot('excited', 'mascot sm') + ('<div class="ph-big">' + PD.L('It\'s your turn!', '轮到你了') + '</div>') +
        (v.timers.turn ? ('<div class="muted" aria-label="' + PD.L('Auto-spin', '自动转') + '">⏱️ ') + R.timer(v.timers.turn) + '</div>' : '') + '</div>' +
        '<div class="stack">' + R.btn(('<span class="b-ico" aria-hidden="true">🎲</span> ' + PD.L('Spin', '随机')), 'spin', '', 'primary wide tall') + R.local(('<span class="b-ico" aria-hidden="true">👆</span> ' + PD.L('Choose a game', '选游戏')), 'choosing', '1', 'gold wide tall', ' data-browse="1"') + '</div>';
    }
    // Opening this list and tapping a tile send a "browse" act (data-browse), which gives the leader at least
    // another 60 s before the auto-spin. The countdown stays in the sticky foot so it's never a surprise.
    var sel = ui.sel;
    return (me.leader ? PDR.cue('👆', 'Choose a game', '选游戏', 'ph-task')
      : PDR.cue('👆', 'Pick for ' + esc(R.leaderName()), '帮' + esc(R.leaderName()) + '选', 'ph-task')) + '<div class="game-list">' + (v.choose || []).map(function (g) {
      var card = PD.ruleCards && PD.ruleCards[g.id], tag = card && card.tag;
      var long = fillText(PD.t(g.blurb), v.settings);
      return '<button type="button" class="game-item' + (tag ? ' tile' : '') + (sel === g.id ? ' on' : '') + '" data-local="sel" data-browse="1" data-v="' + esc(g.id) + '" style="border-color:' + esc(g.color) + '"' +
        ' title="' + esc(long) + '" aria-label="' + esc(PD.t(g.name) + PD.L(': ', '：') + long) + '">' +
        (tag ? '<span class="gi-ico" aria-hidden="true">' + PDR.gameIcon(g.id) + '</span>' : '') +
        '<span class="gi-name">' + zhSpan(esc(PD.t(g.name))) + '</span>' +
        (tag ? '<span class="gi-blurb">' + zhSpan(esc(PD.t(tag))) + '</span>'
          : '<span class="gi-blurb">' + zhSpan(esc(fillText(PD.t(g.blurb), v.settings))) + '</span>') + '</button>';
    }).join('') + '</div><div class="sticky-foot">' +
      (v.timers.turn ? '<div class="sf-timer muted center" aria-label="' + PD.L('Auto-spin', '自动转') + '">⏱️ ' + R.timer(v.timers.turn) + ' · ' + PD.L('auto-spin', '自动转') + '</div>' : '') +
      '<div class="row">' + R.local(PD.L('← Back', '← 返回'), 'choosing', '', 'ghost') +
      R.btn(('▶ ' + PD.L('Play', '开始')), 'choose', sel || '', 'primary', sel ? '' : ' disabled') + '</div></div>';
  };

  P.rules = function (v, R) {
    var meta = v.rules.game, rr = rulesFor(meta.id, v.settings), me = v.me;
    var role = me.leader ? rr.role.leader : rr.role.others;
    var h = '<div class="ph-game-name" style="border-color:' + esc(meta.color) + '">' + bi(meta.name, 'm') + '</div>';
    var pics = PDR.picCard(meta.id);
    if (me.leader) {
      h += PDR.cue('👑', 'You lead!', '你主持', 'ph-task') +
        (pics ? '<div class="card">' + pics + PDR.more(R.ruleList(ruleLines(rr.short), true)) + '</div>' : '<div class="card">' + R.ruleList(ruleLines(rr.short), true) + '</div>') +
        R.btn(('✅ ' + PD.L('I\'m ready', '准备好了')), 'ready', '', 'primary wide tall');
    } else {
      var roleHtml = role ? '<div class="card role"><div class="r-en">' + zhSpan(esc(PD.t(role))) + '</div></div>' : '';
      h += (pics ? '<div class="card">' + pics + PDR.more(roleHtml) + '</div>' + R.lookUp('') : roleHtml + R.lookUp(''));
      if (me.vip) h += R.btn(('▶ ' + PD.L('Start now', '开始')), 'startnow', '', 'ghost wide');
    }
    return h;
  };

  P.results = function (v, R) {
    var me = v.me, canNext = me.vip || (v.lastResult && v.lastResult.leader === me.id);
    var h = '<div class="ph-result ' + (v.myPts ? 'good' : '') + '"><div class="ph-big" aria-label="' + (v.myPts ? PD.L('+' + v.myPts + ' for you!', '你+' + v.myPts) : PD.L('No points this turn', '这轮没有分')) + '">' + (v.myPts ? '+' + v.myPts + ' 🎉' : '0 🤷') + '</div>' +
      '<div class="muted">' + esc(v.lastResult ? PD.t(v.lastResult.title) : '') + '</div></div>' + R.lookUp('');
    if (me.vip || canNext) h += R.btn(('🏆 ' + PD.L('Scores', '看分数')), 'next', '', 'gold wide');
    return h;
  };

  P.board = function (v, R) {
    var me = v.me;
    var nx = v.next ? (v.next.kind === 'turn' ? ('<span aria-label="' + PD.L('Next', '下一步') + '">➡️</span> ') + nextAv(v.next, v) + esc(v.next.name) + (v.next.name === me.name ? PD.L(' (you!)', '（你！）') : '') : nextLabel(v.next, v)) : '';
    return '<div class="ph-center"><div class="ph-big" aria-label="' + PD.L(me.score + ' points', me.score + '分') + '"><span aria-hidden="true">🏆</span> ' + me.score + '</div><div class="ph-task">' + PD.L('#' + (me.rank || '–'), '第' + (me.rank || '–') + '名') + '</div>' +
      '<div class="muted">' + nx + '</div></div>' + (me.vip || (v.lastResult && v.lastResult.leader === me.id) ? R.btn(('▶ ' + PD.L('Continue', '继续')), 'next', '', 'primary wide') : '');
  };

  P.reflect = function (v, R) {
    var me = v.me, r = v.reflect;
    var h = '<div class="card prompt-card">' + R.lantern() + bi(r.prompt, 'm') + '</div>' +
      PDR.cue('🗣️', 'Share out loud', '说出来', 'ph-task') +
      R.btn(r.mine ? ('✋ ' + PD.L('I shared ✓', '我分享了')) : ('✋ ' + PD.L('I shared', '我分享了')), 'shared', r.mine ? 'off' : 'on', (r.mine ? 'jade' : 'ghost') + ' wide tall', ' aria-pressed="' + (r.mine ? 'true' : 'false') + '"') +
      (v.timers.reflect ? '<div class="muted center"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.reflect) + '</div>' : '');
    if (me.vip) {
      h += ('<div class="card vip-card"><div class="vip-h">⭐ ' + PD.L('Who shared?', '谁分享了') + '</div><div class="chips">') +
        v.players.filter(function (p) { return !p.watcher && !p.pending; }).map(function (p) {
          var on = r.shared && r.shared.indexOf(p.id) >= 0;
          return R.btn(R.av(p, 26, { bob: false }) + ' ' + esc(p.name) + (on ? ' ✓' : ''), 'vshare', p.id, on ? 'chip on has-av' : 'chip has-av');
        }).join('') + '</div>' + R.btn(('✅ ' + PD.L('Done', '完成')), 'reflectdone', '', 'jade wide', (' aria-label="' + PD.L('Done: +1 each who shared', '完成：分享的人各+1') + '"')) + '</div>';
    }
    return h;
  };

  P.wish = function (v, R) {
    var me = v.me, w = v.wish;
    var h;
    if (w.done) {
      h = '<div class="ph-center">' + R.lantern() + '<div class="ph-big">' + (w.done === 'wish' ? ('🏮 ' + PD.L('Lit ✓', '点亮了')) : ('⏭ ' + PD.L('Skipped', '跳过'))) + '</div>' +
        '<div class="muted" aria-label="' + PD.L(w.lit + ' of ' + w.total + ' lanterns lit. Look up!', '已点亮' + w.lit + '/' + w.total + '盏灯笼，看大屏幕！') + '">' + w.lit + ' / ' + w.total + ' 🏮 · 👀</div></div>';
    } else {
      h = PDR.cue('🏮', 'Make a wish', '许个愿', 'ph-task') + (v.timers && v.timers.wish ? '<div class="h-line"><span aria-hidden="true">⏱️</span> ' + R.timer(v.timers.wish) + '</div>' : '') + (('<div class="muted" aria-label="' + PD.L('One secret wish for 2027. No names are shown.', '给2027年许一个秘密心愿，不显示名字。') + '">🤫 ') + PD.L('No names', '不显示名字') + '</div>') +
        ('<form class="wish-form" data-form="wish"><textarea name="v" data-keep="wish" maxlength="80" rows="4" placeholder="' + PD.L('In 2027 I wish…', '2027年我希望……') + '" aria-label="' + PD.L('Your wish for 2027', '你的2027心愿') + '"></textarea>') +
        '<div class="count-small"><span data-count-for="wish">0</span> / 80</div><div class="form-msg" role="status">' + esc(R.ui.msg || '') + '</div>' +
        ('<div class="row"><button type="button" class="btn ghost" data-act="wish" data-v="">⏭ ' + PD.L('Skip', '跳过') + ('</button><button type="submit" class="btn gold" aria-label="' + PD.L('Hang my lantern', '挂上我的灯笼') + '">🏮 ') + PD.L('Hang it', '挂上') + '</button></div></form>');
    }
    if (me.vip) h += R.btn(('🎈 ' + PD.L('Float now', '放飞')), 'floatnow', '', 'ghost wide');
    return h;
  };

  P.reveal = function (v, R) {
    var m = v.mine;
    if (!m) return R.lookUp('');
    return R.lookUp(m.revealed ? '<b>#' + m.rank + '</b> · 🏆 ' + m.score : '🥁') +
      (v.me.vip ? R.btn(('⏭ ' + PD.L('Reveal next', '下一个')), 'next', '', 'gold wide') : '');
  };

  P.winner = function (v, R) {
    var m = v.mine, me = v.me;
    var h = m && m.king
      ? '<div class="ph-center king">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l', { crown: true }) + ('<div class="ph-big">👑 ' + PD.L('You\'re the Dumpling King!', '饺子王！') + '</div><div class="muted">🏆 ') + m.score + '</div>' + R.mascot('crowned', 'mascot sm') + '</div>'
      : '<div class="ph-center">' + (m ? '<div class="ph-big" aria-label="' + PD.L('Number ' + m.rank + ', ' + m.score + ' points', '第' + m.rank + '名，' + m.score + '分') + '">#' + m.rank + ' · 🏆 ' + m.score + '</div>' : '') + R.lookUp('') + '</div>';
    if (me.vip) h += R.btn(('🏮 ' + PD.L('Lantern wall', '许愿灯')), 'next', '', 'gold wide');
    return h;
  };

  P.wall = function (v, R) {
    if (!v.me.vip) return R.lookUp('🏮');
    return R.lookUp('') + '<div class="stack">' + R.btn(('🔁 ' + PD.L('Play again', '再来一局')), 'again', '', 'gold wide tall', (' aria-label="' + PD.L('Play again with the same players', '同样的人再玩一局') + '"')) +
      R.btn(('🏠 ' + PD.L('New lobby', '新房间')), 'lobby', '', 'wide') + R.btn(('⏹ ' + PD.L('End the night', '结束')), 'end', '', 'ghost wide') + '</div>';
  };

  P.pause = function (v, R) {
    var p = v.pause;
    if (!p) return '';
    if (p.reason === 'leader') {
      if (v.me.leader) return '';
      return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + (v.leader ? R.av(v.leader.id, 28, { bob: false }) + ' ' : '') + '⏳ ' + PD.L('Waiting for ' + esc(p.name), '等' + esc(p.name)) +
        (v.me.vip && p.choices ? '<div class="row">' + R.btn(('⏳ ' + PD.L('Wait', '等')), 'lwait', '', 'ghost small') + R.btn(('⏭ ' + PD.L('Skip turn', '跳过')), 'lskip', '', 'gold small') + R.btn(('🔁 ' + PD.L('Later', '稍后')), 'llater', '', 'small', (' aria-label="' + PD.L('Lead later', '稍后主持') + '"')) + '</div>' : '') + '</div>';
    }
    return '<div class="pause-banner">' + R.mascot('sleepy', 'mascot xs') + '⏸ ' + PD.L('Need ' + v.minP + ' players', '需要' + v.minP + '人') + (v.me.vip ? '<div class="row">' + R.btn(('⏹ ' + PD.L('End the night', '结束')), 'endnight', '', 'ghost small') + '</div>' : '') + '</div>';
  };

  P.menu = function (v, R) {
    var s = v.settings, n = v.phase, me = v.me;
    var ps = v.players.filter(function (p) { return !p.watcher; });
    function opt(label, val, on) { return R.btn(label, 'set', val, on ? 'chip on' : 'chip'); }
    return ('<div class="menu-sheet"><div class="menu-card"><div class="menu-top"><div class="title">' + PD.L('VIP controls', '房主设置') + '</div>') + R.local(PD.L('Close', '关闭'), 'menu', '', 'ghost small') + '</div>' +
      (n === 'game' || n === 'turn' || n === 'spin' || n === 'rules' ? R.btn(PD.L('Skip this game', '跳过这个游戏'), 'skipgame', '', 'gold wide') : '') +
      (v.turns && ['lobby', 'wish', 'reveal', 'winner', 'wall', 'ended'].indexOf(n) < 0 ? R.btn(PD.L('End the night now', '现在结束'), 'endnight', '', 'ghost wide') : '') +
      '<div class="chips">' + opt(PD.L('Timers normal', '正常计时'), 'timers:normal', s.timers === 'normal') + opt(PD.L('Extended +50%', '加时 +50%'), 'timers:extended', s.timers === 'extended') + '</div>' +
      '<div class="chips">' + opt(PD.L('Forehead 60 s', '额头猜词 60秒'), 'fh:60', s.foreheadSecs === 60) + opt('90 s', 'fh:90', s.foreheadSecs === 90) + '</div>' +
      '<div class="chips">' + opt(s.locked ? PD.L('Room locked 🔒', '房间已锁 🔒') : PD.L('Lock room', '锁房间'), s.locked ? 'lock:off' : 'lock:on', s.locked) + '</div>' +
      (n !== 'lobby' ? ('<div class="menu-sec">' + PD.L('Sit out', '暂停参加') + '</div><div class="menu-players">') + ps.map(function (p) {
        return '<div class="mp">' + R.av(p, 's', { bob: false }) + '<span class="mp-n">' + esc(p.name) + (p.id === me.id ? PD.L(' (you)', '（你）') : '') + (p.connected ? '' : (' <small>' + PD.L('(offline)', '（离线）') + '</small>')) + '</span>' +
          R.btn(p.sitting ? PD.L('Back in', '回来') : PD.L('Sit out', '暂停参加'), 'sit', p.id, 'mini') + '</div>';
      }).join('') + '</div>' : '') + '</div></div>';
  };

  PDR.phoneScreen = function (v, R) {
    var me = v.me;
    var body;
    if (me.watcher && v.phase !== 'ended') body = (('<div class="ph-center"><div class="ph-big" aria-label="' + PD.L('You\'re watching: the room is full or locked', '你在观看：房间满了或已锁') + '">👀 ') + PD.L('You\'re watching', '观众') + '</div></div>') + R.lookUp('');
    else if (me.pending && v.phase !== 'lobby') body = '<div class="ph-center">' + R.av({ id: me.id, name: me.name, outfit: me.outfit, acc: me.acc, style: me.style, fig: me.fig }, 'l') + ('<div class="ph-big">' + PD.L('You\'re in!', '你进来了！') + '</div>') + PDR.cue('⏭', 'Join next turn', '下一轮加入', 'ph-task') + '</div>' + R.lookUp('');
    else {
      switch (v.phase) {
        case 'lobby': body = P.lobby(v, R); break;
        case 'intro': body = R.lookUp('') + (me.vip ? R.btn(('⏭ ' + PD.L('Skip intro', '跳过')), 'skipintro', '', 'ghost wide') : ''); break;
        case 'turn': body = P.turn(v, R); break;
        case 'spin': body = R.lookUp('🎲'); break;
        case 'rules': body = v.rules ? P.rules(v, R) : R.lookUp(''); break;
        case 'game':
          if (v.game && v.game.inGame && v.game.view) {
            var def = PDR.getGame(v.game.meta.id);
            try { body = v.game.view.error ? R.lookUp('') : def.renderPhone(v.game.view, R); } catch (e) { body = R.lookUp(''); }
          } else body = R.lookUp(me.sitting ? ('🪑 ' + PD.L('Sitting out', '暂停')) : '');
          break;
        case 'results': body = P.results(v, R); break;
        case 'board': body = P.board(v, R); break;
        case 'reflect': body = v.reflect ? P.reflect(v, R) : ''; break;
        case 'wish': body = v.wish ? P.wish(v, R) : ''; break;
        case 'reveal': body = P.reveal(v, R); break;
        case 'winner': body = P.winner(v, R); break;
        case 'wall': body = P.wall(v, R); break;
        case 'ended': body = '<div class="ph-center"><div class="ph-big">' + PD.L('Thanks for playing!', '新年快乐！') + '</div></div>'; break;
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
