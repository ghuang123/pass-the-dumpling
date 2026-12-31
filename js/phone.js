/* Pass the Dumpling — game room: a player's phone. Connects to the host screen, keeps a rejoin token in
   localStorage, reconnects by itself, keeps the screen awake, and renders what the host sends.
   The selfie (if any) stays in this phone's IndexedDB and is sent peer to peer to the host for the session. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  var KEY = 'ptd-room-v1';
  var BACKOFF = [1000, 2000, 4000, 8000];
  var OUTFITS = ['red', 'gold', 'jade', 'pink', 'sky', 'lavender'];

  var app, regions, kind = 'peer';
  var code = '', conn = null, store = {}, view = null, offset = 0, ui = {};
  var screen = 'connecting', who = null, started = false, msg = '', pendingJoin = false, joinedOnce = false;
  var lastErr = '', retry = 0, retryTimer = null, lastMsgAt = 0, lastBuzz = '', lastPhase = '';
  var wake = null, form = { name: '', outfit: '', acc: '', style: '', fig: '' }, lastTap = {};

  function loadStore() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: rejoin by name instead */ } }
  function myToken() { return store.code === code ? store.token || null : null; }
  function send(obj) { if (conn && conn.open) conn.send(obj); }
  function now() { return Date.now() + offset; }

  // ---------- connection ----------
  function connect() {
    clearTimeout(retryTimer);
    if (conn) { var old = conn; conn = null; try { old.close(); } catch (e) { /* ignore */ } }
    if (!PDR.validCode(code)) { screen = 'join'; render(); return; }
    lastErr = '';
    if (!joinedOnce && screen !== 'join') screen = 'connecting';
    var T = PDR.transport[kind] || PDR.transport.peer;
    var c = conn = T.client(code);
    c.onOpen(function () {
      if (conn !== c) return;
      retry = 0;
      lastMsgAt = Date.now();
      c.send({ t: 'hello', token: myToken() });
    });
    c.onError(function (t) { lastErr = t; });
    c.onMessage(function (m) { if (conn === c) onMsg(m); });
    c.onClose(function () {
      if (conn !== c) return;
      conn = null;
      if (screen === 'ended' || screen === 'replaced') return;
      if (lastErr === 'no-room' && !joinedOnce) { screen = 'noroom'; render(); return; }
      if (lastErr === 'nolib') { screen = 'nolib'; render(); return; }
      if (joinedOnce) screen = 'lost';
      render();
      retryTimer = setTimeout(connect, BACKOFF[Math.min(retry++, BACKOFF.length - 1)]);
    });
    render();
  }

  function onMsg(m) {
    lastMsgAt = Date.now();
    switch (m.t) {
      case 'who':
        who = m.rejoin || [];
        started = !!m.started;
        if (screen !== 'join') screen = 'join';
        if (pendingJoin) sendJoin();
        render();
        break;
      case 'welcome':
        pendingJoin = false;
        store = { code: m.code, id: m.id, token: m.token, name: m.name, outfit: m.outfit, acc: m.acc, style: m.style || store.style || '', fig: m.fig || store.fig || '' };
        saveStore();
        joinedOnce = true;
        screen = 'live';
        msg = '';
        var mine = PD.avatar && PD.avatar.get('me');
        if (mine) { PD.avatar.setTemp(m.id, mine); send({ t: 'photo', data: mine }); }
        wakeLock();
        render();
        break;
      case 'state':
        view = m.v;
        offset = (m.v.now || Date.now()) - Date.now();
        if (view.phase !== lastPhase) { ui = { menu: ui.menu }; lastPhase = view.phase; try { window.scrollTo(0, 0); } catch (e) { /* ignore */ } }
        if (view.buzz && view.buzz !== lastBuzz) { try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) { /* ignore */ } }
        lastBuzz = view.buzz || '';
        if (screen !== 'live') screen = 'live';
        render();
        break;
      case 'avatar':
        if (PD.avatar && m.id !== store.id) PD.avatar.setTemp(m.id, m.data);
        render();
        break;
      case 'err':
        if (m.code === 'dup') { msg = (m.name || 'That name') + ' is already here. Try ' + (m.name || 'Mom') + '2 or a nickname.'; ui.msg = msg; }
        else if (m.code === 'word') { msg = 'Try another word 🙂'; ui.msg = msg; }
        else if (m.code === 'name') { msg = 'Type your name first.'; ui.msg = msg; }
        else if (m.code === 'taken') { msg = 'Someone already took that seat.'; who = m.rejoin || who; }
        pendingJoin = false;
        render();
        break;
      case 'removed':
        store.token = null; saveStore();
        view = null; joinedOnce = false; screen = 'join';
        msg = 'You were taken out of the lobby. Join again if that was a mistake.';
        send({ t: 'hello', token: null });
        render();
        break;
      case 'replaced':
        screen = 'replaced';
        render();
        break;
      case 'ended':
        store = { name: store.name, outfit: store.outfit, style: store.style, fig: store.fig }; saveStore();
        screen = 'ended';
        render();
        break;
    }
  }

  function sendJoin() {
    var name = PDR.tidyName(form.name || store.name || '');
    if (!name) { msg = 'Type your name first.'; pendingJoin = false; render(); return; }
    if (!PDR.cleanText(name)) { msg = 'Try another word 🙂'; pendingJoin = false; render(); return; }
    store.name = name; store.outfit = form.outfit || store.outfit || 'red'; store.acc = form.acc || store.acc || 'none';
    store.style = form.style || store.style || ''; store.fig = form.fig || store.fig || ''; saveStore();
    if (conn && conn.open) { send({ t: 'join', name: name, outfit: store.outfit, acc: store.acc, style: store.style, fig: store.fig }); pendingJoin = false; }
    else { pendingJoin = true; connect(); }
  }

  // heartbeat: tell the host we're here; notice a host that went quiet
  setInterval(function () {
    if (!conn || !conn.open) return;
    send({ t: 'ping' });
    if (Date.now() - lastMsgAt > 10000) { try { conn.close(); } catch (e) { /* ignore */ } }
  }, 3000);

  function wakeLock() {
    try {
      if (navigator.wakeLock && document.visibilityState === 'visible' && !wake) {
        navigator.wakeLock.request('screen').then(function (w) {
          wake = w;
          w.addEventListener('release', function () { wake = null; });
        }, function () { /* not allowed here: fine */ });
      }
    } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    wakeLock();
    if ((!conn || !conn.open) && screen !== 'ended' && screen !== 'noroom' && PDR.validCode(code)) { retry = 0; connect(); }
  });

  // ---------- rendering ----------
  function setRegion(name, html) {
    var el = regions[name];
    if (el._html === html) return;
    // keep what the person is typing across re-renders
    var kept = {}, focusKey = null, selS = 0, selE = 0;
    var ins = el.querySelectorAll('[data-keep]');
    for (var i = 0; i < ins.length; i++) kept[ins[i].getAttribute('data-keep')] = ins[i].value;
    var ae = document.activeElement;
    if (ae && el.contains(ae) && ae.getAttribute && ae.getAttribute('data-keep')) { focusKey = ae.getAttribute('data-keep'); try { selS = ae.selectionStart; selE = ae.selectionEnd; } catch (e) { /* ignore */ } }
    el.innerHTML = html;
    el._html = html;
    var outs = el.querySelectorAll('[data-keep]');
    for (var j = 0; j < outs.length; j++) {
      var k = outs[j].getAttribute('data-keep');
      if (kept[k] != null) outs[j].value = kept[k];
      updateCount(outs[j]);
      if (k === focusKey) { try { outs[j].focus({ preventScroll: true }); outs[j].setSelectionRange(selS, selE); } catch (e) { /* ignore */ } }
    }
  }
  function updateCount(input) {
    var k = input.getAttribute('data-keep');
    var c = document.querySelector('[data-count-for="' + k + '"]');
    if (c) c.textContent = String((input.value || '').length);
  }

  function esc(s) { return PD.esc(s); }
  function swatches(sel) {
    var O = (PD.avatar && PD.avatar.OUTFITS) || {};
    return '<div class="av-swatches">' + OUTFITS.map(function (k) {
      return '<button type="button" class="av-sw" data-outfit="' + k + '" aria-pressed="' + (sel === k) + '" aria-label="' + esc(O[k] ? O[k].en : k) + '" style="background:' + esc(O[k] ? O[k].c : '#ccc') + '"></button>';
    }).join('') + '</div>';
  }

  function joinScreen() {
    var outfit = form.outfit || store.outfit || 'red';
    var name = form.name != null && form.name !== '' ? form.name : (store.name || '');
    var me = { id: 'me', name: name || '?', outfit: outfit, acc: form.acc || store.acc || 'none', style: form.style || store.style || '', fig: form.fig || store.fig || '' };
    var rejoin = (who || []).filter(Boolean);
    return '<div class="join">' +
      '<div class="join-head">' + PD.mascot('happy', 'mascot sm') + '<div><div class="title">Join the game</div><div class="muted" lang="zh-Hans">加入游戏 · jiārù yóuxì</div></div></div>' +
      (rejoin.length ? '<div class="card rejoin"><div class="rj-h">👋 Are you one of these? · 你是其中一位吗？</div><div class="muted" aria-label="Tap your name to get your seat and points back.">👆 Tap your name · <span lang="zh-Hans">点你的名字</span></div><div class="choice-grid">' +
        rejoin.map(function (p) { return '<button type="button" class="choice" data-claim="' + esc(p.id) + '">' + (PD.avatarHTML ? PD.avatarHTML(p, 's', { bob: false }) : '') + '<span class="choice-n">' + esc(p.name) + '</span></button>'; }).join('') +
        '</div><div class="muted center">⬇️ New name · <span lang="zh-Hans">新名字</span></div></div>' : '') +
      '<form class="join-form" data-joinform="1">' +
      '<label class="lbl" for="jcode">🔑 Room code · 房间号</label>' +
      '<input id="jcode" class="code-in" data-keep="code" value="' + esc(code) + '" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text" aria-label="Room code">' +
      '<label class="lbl" for="jname">✍️ Your name · 名字</label>' +
      '<input id="jname" class="name-in" data-keep="name" value="' + esc(name) + '" maxlength="12" autocomplete="nickname" enterkeyhint="go" placeholder="Name · 名字" aria-label="Your name">' +
      '<div class="join-av"><div class="join-prev">' + (PD.avatarHTML ? PD.avatarHTML(me, 'm') : '') + '</div><div class="stack">' +
      (PD.avatar && PD.avatar.pickerHTML ? PD.avatar.pickerHTML(me, { compact: true }) : '<div class="lbl">👗 Outfit · 衣服</div>' + swatches(outfit)) +
      '<button type="button" class="btn ghost small" data-selfie="1" aria-label="Add a selfie (optional)">🤳 Selfie? · 自拍</button></div></div>' +
      '<div class="muted small-note" aria-label="Your photo stays on your phone and is only sent to the big screen for tonight.">🔒 Tonight only · 只用今晚</div>' +
      (msg ? '<div class="form-msg err" role="alert">' + esc(msg) + '</div>' : '') +
      (started ? '<div class="muted" aria-label="The game already started: you\'ll join at the next turn, or watch if the room is full.">⏭ Join next turn · 下一轮加入</div>' : '') +
      '<button type="submit" class="btn primary wide tall">▶ Join · 加入</button>' +
      '</form></div>';
  }

  // which game's background: the rules card and play screens use that game's art
  function themeGame(v) {
    if (v.phase === 'rules' && v.rules && v.rules.game) return v.rules.game.id;
    if (v.phase === 'game' && v.game && v.game.meta) return v.game.meta.id;
    return '';
  }

  function render() {
    if (!regions) return;
    var top = '', body = '', over = '';
    if (screen === 'live' && view && view.me) {
      var R = PDR.makeR(view, { ui: ui, now: now, side: 'phone' });
      var out = PDR.phoneScreen(view, R);
      top = out.top; body = out.body; over = out.over;
      document.body.classList.toggle('fh-full', !out.top);
    } else if (screen === 'lost') {
      if (view && view.me) {
        var R2 = PDR.makeR(view, { ui: {}, now: now, side: 'phone' });
        var o2 = PDR.phoneScreen(view, R2);
        top = o2.top; body = '<div class="dim">' + o2.body + '</div>';
      }
      over = '<div class="lost-banner" role="status">' + PD.mascot('sleepy', 'mascot xs') + '<div class="spinner" aria-hidden="true"></div><div><b>📺 Waiting for the big screen…</b> <span lang="zh-Hans">等大屏幕</span><div class="muted" aria-label="Room ' + esc(code) + '. Reconnecting by itself.">🔑 ' + esc(code) + ' · 📶…</div></div>' +
        '<button type="button" class="btn small" data-retry="1">🔁 Try now · 重试</button></div>';
    } else if (screen === 'noroom') {
      body = '<div class="ph-center">' + PD.mascot('happy', 'mascot sm') + '<div class="ph-big">🤔 No room ' + esc(code) + '</div><div class="ph-task">📺 Check the code · <span lang="zh-Hans">核对房间号</span></div></div>' +
        '<form class="join-form" data-codeform="1"><input class="code-in" data-keep="code" value="' + esc(code) + '" maxlength="4" autocapitalize="characters" aria-label="Room code"><button type="submit" class="btn primary wide">🔁 Try again · 重试</button></form>';
    } else if (screen === 'nolib') {
      body = '<div class="ph-center"><div class="ph-big">📶 Can\'t connect · <span lang="zh-Hans">连不上</span></div><div class="ph-task" aria-label="The connection library didn\'t load. Check your internet, then reload.">🌐 Check internet · <span lang="zh-Hans">检查网络</span></div><button type="button" class="btn primary wide" data-reload="1">🔁 Reload · 刷新</button></div>';
    } else if (screen === 'replaced') {
      body = '<div class="ph-center"><div class="ph-big">📱 Opened somewhere else · <span lang="zh-Hans">在别处打开了</span></div><button type="button" class="btn primary wide" data-retry="1">👆 Use this phone · 用这个手机</button></div>';
    } else if (screen === 'ended') {
      body = '<div class="ph-center">' + PD.mascot('celebrate', 'mascot') + '<div class="ph-big">Thanks for playing! 新年快乐！</div><div class="muted">🔒 Room closed · <span lang="zh-Hans">房间已关</span></div></div>';
    } else if (screen === 'join') {
      body = joinScreen();
    } else {
      body = '<div class="ph-center"><div class="spinner" aria-hidden="true"></div><div class="ph-task">📶 Connecting · <span lang="zh-Hans">连接中</span> 🔑 ' + esc(code) + '</div></div>' +
        (who === null ? '' : joinScreen());
    }
    if (PD.theme) {
      if (view && view.me && (screen === 'live' || screen === 'lost')) PD.theme.show(view.phase, themeGame(view));
      else PD.theme.show(screen === 'ended' ? 'ended' : 'lobby');
    }
    setRegion('top', top);
    setRegion('body', body);
    setRegion('over', over);
  }

  // live countdowns
  setInterval(function () {
    var els = document.querySelectorAll('[data-end]');
    var t = now();
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.hasAttribute('data-frozen')) continue;
      var s = Math.max(0, Math.ceil((+el.getAttribute('data-end') - t) / 1000));
      var txt = el.hasAttribute('data-count') ? (s > 0 ? String(s) : 'Go!') : String(s);
      if (el.textContent !== txt) el.textContent = txt;
      if (!el.hasAttribute('data-count')) el.classList.toggle('low', s <= 5);
      var wb = el.closest ? el.closest('[data-warnbox]') : null;
      if (wb) wb.classList.toggle('warn', s <= +wb.getAttribute('data-warnbox'));
    }
    autoLockDrafts(t);
  }, 200);

  // Typed but never tapped "Lock it in"? Send it just before time runs out, so the words aren't lost.
  function autoLockDrafts(t) {
    var forms = document.querySelectorAll('form[data-form]');
    if (!forms.length) return;
    var tm = document.querySelector('[data-end]:not([data-frozen]):not([data-count])');
    if (!tm) return;
    var left = +tm.getAttribute('data-end') - t;
    if (left > 1500 || left < -500) return;
    for (var i = 0; i < forms.length; i++) {
      var f = forms[i];
      if (f._autoLocked) continue;
      var input = f.querySelector('[name="v"]');
      if (!input || !String(input.value || '').trim()) continue;
      f._autoLocked = true;
      submitForm(f);
    }
  }
  function submitForm(f) {
    try { if (f.requestSubmit) { f.requestSubmit(); return; } } catch (e) { /* fall through */ }
    onSubmit({ target: f, preventDefault: function () {} });
  }
  // Enter (or the keyboard's Done key) locks the answer in. Never while a Chinese IME is still composing.
  function onKeyDown(ev) {
    if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing || ev.keyCode === 229) return;
    var t = ev.target;
    if (!t || t.tagName !== 'TEXTAREA') return;
    var f = t.closest ? t.closest('form[data-form]') : null;
    if (!f) return;
    ev.preventDefault();
    submitForm(f);
  }

  // ---------- input ----------
  function onClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target : null;
    if (!t) return;
    var b = t.closest('[data-act],[data-local],[data-claim],[data-outfit],[data-selfie],[data-retry],[data-reload],[data-pickstyle],[data-pickfig]');
    if (!b || b.disabled) return;
    if ((b.hasAttribute('data-pickstyle') || b.hasAttribute('data-pickfig')) && PD.avatar && PD.avatar.applyPick) {
      if (b.closest('.av-ed')) return; // the selfie editor handles its own picker
      readForm();
      var ps = b.hasAttribute('data-pickstyle');
      var pk = PD.avatar.applyPick({ id: 'me', outfit: form.outfit || store.outfit, style: form.style || store.style, fig: form.fig || store.fig },
        ps ? 'style' : 'fig', b.getAttribute(ps ? 'data-pickstyle' : 'data-pickfig'));
      form.style = pk.style; form.fig = pk.fig; form.outfit = pk.outfit;
      render();
      return;
    }
    if (b.hasAttribute('data-retry')) { retry = 0; screen = joinedOnce ? 'lost' : 'connecting'; connect(); return; }
    if (b.hasAttribute('data-reload')) { location.reload(); return; }
    if (b.hasAttribute('data-claim')) { send({ t: 'claim', id: b.getAttribute('data-claim') }); return; }
    if (b.hasAttribute('data-outfit')) { readForm(); form.outfit = b.getAttribute('data-outfit'); render(); return; }
    if (b.hasAttribute('data-selfie')) { readForm(); openEditor(false); return; }
    if (b.hasAttribute('data-local')) {
      var k = b.getAttribute('data-local'), v = b.getAttribute('data-v') || '';
      if (k === 'edit') { openEditor(true); return; }
      if (b.hasAttribute('data-browse')) send({ t: 'act', a: 'browse', v: '' }); // leader is reading the game list: hold the auto-spin
      ui[k] = v || null;
      render();
      return;
    }
    var a = b.getAttribute('data-act'), val = b.getAttribute('data-v') || '';
    var key = a + '|' + val, tnow = Date.now();
    if (lastTap[key] && tnow - lastTap[key] < 350) return; // ignore double taps
    lastTap[key] = tnow;
    if (b.hasAttribute('data-sfx')) PD.sfx(b.getAttribute('data-sfx'));
    if (a === 'wish' && val === '') { send({ t: 'act', a: 'wish', v: '' }); return; }
    send({ t: 'act', a: a, v: val });
  }
  function readForm() {
    var n = document.querySelector('[data-keep="name"]');
    if (n) form.name = n.value;
    var c = document.querySelector('[data-keep="code"]');
    if (c) { var cv = String(c.value || '').toUpperCase().replace(/[^A-Z]/g, ''); if (cv) code = cv; }
  }
  function onSubmit(ev) {
    var f = ev.target;
    if (!f || !f.getAttribute) return;
    ev.preventDefault();
    if (f.hasAttribute('data-rename')) { // lobby: change my name
      var ni = f.querySelector('[name="v"]');
      var nn = PDR.tidyName(ni ? ni.value : '');
      if (!nn) { ui.msg = 'Type your name first.'; render(); return; }
      if (!PDR.cleanText(nn)) { ui.msg = 'Try another word 🙂'; render(); return; }
      ui.msg = ''; ui.rename = null;
      store.name = nn; saveStore();
      send({ t: 'profile', name: nn });
      render();
      return;
    }
    if (f.hasAttribute('data-joinform') || f.hasAttribute('data-codeform')) {
      var before = code;
      readForm();
      if (!PDR.validCode(code)) { msg = 'Room codes are 4 letters, like ABCD.'; render(); return; }
      try { history.replaceState(null, '', location.pathname + '?room=' + code + (kind === 'local' ? '&local=1' : '')); } catch (e) { /* ignore */ }
      if (f.hasAttribute('data-codeform')) { screen = 'connecting'; who = null; connect(); return; }
      if (code !== before || !conn) { pendingJoin = true; form.name = form.name || store.name; store.name = PDR.tidyName(form.name); connect(); return; }
      sendJoin();
      return;
    }
    var action = f.getAttribute('data-form');
    if (action) {
      var input = f.querySelector('[name="v"]');
      var val = input ? String(input.value || '').trim() : '';
      if (val && !PDR.cleanText(val)) { ui.msg = 'Try another word 🙂'; render(); return; }
      ui.msg = '';
      send({ t: 'act', a: action, v: val });
      if (input) { input.value = ''; try { input.blur(); } catch (e) { /* ignore */ } }
    }
  }
  function onInput(ev) {
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute('data-keep')) {
      updateCount(t);
      if (t.getAttribute('data-keep') === 'name') form.name = t.value;
      if (t.getAttribute('data-keep') === 'code') t.value = String(t.value || '').toUpperCase().replace(/[^A-Z]/g, '').replace(/[IO]/g, '').slice(0, 4);
    }
  }

  function openEditor(live) {
    if (!PD.avatar) return;
    var outfit = live && view ? view.me.outfit : (form.outfit || store.outfit || 'red');
    var name = live && view ? view.me.name : (form.name || store.name || '?');
    var acc = live && view ? view.me.acc : (form.acc || store.acc || 'none');
    var style = live && view ? view.me.style : (form.style || store.style || '');
    var fig = live && view ? view.me.fig : (form.fig || store.fig || '');
    PD.avatar.openEditor({ id: 'me', name: name, outfit: outfit, acc: acc, style: style, fig: fig }, {
      onChange: function (meta) {
        if (meta && meta.outfit) {
          form.outfit = meta.outfit; form.acc = meta.acc || 'none'; form.style = meta.style || ''; form.fig = meta.fig || '';
          store.outfit = meta.outfit; store.acc = form.acc; store.style = form.style; store.fig = form.fig; saveStore();
          if (live) send({ t: 'profile', outfit: meta.outfit, acc: form.acc, style: form.style, fig: form.fig });
        }
      },
      onClose: function () {
        var mine = PD.avatar.get('me');
        if (live && store.id) { PD.avatar.setTemp(store.id, mine || null); send({ t: 'photo', data: mine || null }); }
        render();
      }
    });
  }

  PDR.phoneApp = {
    start: function (opts) {
      opts = opts || {};
      kind = opts.kind || 'peer';
      code = String(opts.code || '').toUpperCase();
      store = loadStore();
      form.outfit = store.outfit || OUTFITS[Math.floor(Math.random() * OUTFITS.length)];
      form.acc = store.acc || 'none';
      form.style = store.style || ''; form.fig = store.fig || '';
      document.body.className = 'phone';
      app = document.getElementById('app');
      app.innerHTML = '<div id="pt"></div><main id="pb"></main><div id="po"></div>';
      regions = { top: document.getElementById('pt'), body: document.getElementById('pb'), over: document.getElementById('po') };
      document.addEventListener('click', onClick);
      document.addEventListener('submit', onSubmit);
      document.addEventListener('input', onInput);
      document.addEventListener('keydown', onKeyDown);
      if (PD.avatar) PD.avatar.load(['me']).then(render, render);
      if (PDR.validCode(code)) { screen = 'connecting'; connect(); }
      else { screen = 'join'; who = []; render(); }
    }
  };
})(window);
