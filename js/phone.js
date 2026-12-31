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
  // Still on "Connecting" after 20 s (or inside an app's built-in browser, which often blocks phone-to-TV links):
  // offer a fresh reload and say what to try. The reload uses a new URL so the newest code loads.
  var connSince = 0;
  var IN_APP = /MicroMessenger|WeChat|FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|TikTok|musical_ly/i.test(navigator.userAgent || '');
  function slowHelp() {
    if (!connSince) { connSince = Date.now(); setTimeout(function () { if (connSince) render(); }, 20500); }
    var slow = Date.now() - connSince > 20000;
    if (!slow && !IN_APP) return '';
    return '<div class="slow-help card">' +
      (IN_APP ? '<div class="ph-task">🧭 ' + PD.L('Open this page in Safari or Chrome', '请用 Safari 或 Chrome 打开') + '</div><div class="muted">' +
        PD.L('Tap ··· (top right), then "Open in Browser". App browsers like WeChat can\'t connect to the big screen.', '点右上角 ···，选“在浏览器打开”。微信等应用里的浏览器连不上大屏幕。') + '</div>' : '') +
      (slow ? '<div class="muted">' + PD.L('Taking a while. Is the big screen still open? Try again, or switch Wi-Fi / mobile data.', '有点慢。大屏幕还开着吗？再试一次，或者换个 Wi-Fi／移动数据。') + '</div>' +
        '<button type="button" class="btn primary wide" data-reload="1">🔄 ' + PD.L('Try again', '再试一次') + '</button>' : '') +
      '</div>';
  }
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
      c.send({ t: 'hello', token: myToken(), lang: PD.lang });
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
        if (m.code === 'dup') { msg = PD.L((m.name || 'That name') + ' is already here. Try ' + (m.name || 'Mom') + '2 or a nickname.', (m.name || '这个名字') + '已经有人用了。试试' + (m.name || '妈妈') + '2或小名。'); ui.msg = msg; }
        else if (m.code === 'word') { msg = PD.L('Try another word 🙂', '换个词吧 🙂'); ui.msg = msg; }
        else if (m.code === 'name') { msg = PD.L('Type your name first.', '先输入名字。'); ui.msg = msg; }
        else if (m.code === 'taken') { msg = PD.L('Someone already took that seat.', '这个位置已经有人了。'); who = m.rejoin || who; }
        pendingJoin = false;
        render();
        break;
      case 'removed':
        store.token = null; saveStore();
        view = null; joinedOnce = false; screen = 'join';
        msg = PD.L('You were taken out of the lobby. Join again if that was a mistake.', '你被移出了大厅。如果是误操作，请重新加入。');
        send({ t: 'hello', token: null, lang: PD.lang });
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
    if (!name) { msg = PD.L('Type your name first.', '先输入名字。'); pendingJoin = false; render(); return; }
    if (!PDR.cleanText(name)) { msg = PD.L('Try another word 🙂', '换个词吧 🙂'); pendingJoin = false; render(); return; }
    store.name = name; store.outfit = form.outfit || store.outfit || 'red'; store.acc = form.acc || store.acc || 'none';
    store.style = form.style || store.style || ''; store.fig = form.fig || store.fig || ''; saveStore();
    if (conn && conn.open) { send({ t: 'join', name: name, outfit: store.outfit, acc: store.acc, style: store.style, fig: store.fig, lang: PD.lang }); pendingJoin = false; }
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
      return '<button type="button" class="av-sw" data-outfit="' + k + '" aria-pressed="' + (sel === k) + '" aria-label="' + esc(O[k] ? PD.t(O[k]) : k) + '" style="background:' + esc(O[k] ? O[k].c : '#ccc') + '"></button>';
    }).join('') + '</div>';
  }

  function joinScreen() {
    var outfit = form.outfit || store.outfit || 'red';
    var name = form.name != null && form.name !== '' ? form.name : (store.name || '');
    var me = { id: 'me', name: name || '?', outfit: outfit, acc: form.acc || store.acc || 'none', style: form.style || store.style || '', fig: form.fig || store.fig || '' };
    var rejoin = (who || []).filter(Boolean);
    return '<div class="join">' +
      '<div class="join-head">' + PD.mascot('happy', 'mascot sm') + '<div><div class="title">' + PD.L('Join the game', '加入游戏') + '</div></div>' + PD.langPill('join-lang') + '</div>' +
      (rejoin.length ? ('<div class="card rejoin"><div class="rj-h">👋 ' + PD.L('Are you one of these?', '你是其中一位吗？') + '</div><div class="muted" aria-label="' + PD.L('Tap your name to get your seat and points back.', '点你的名字，找回座位和分数。') + '">👆 ' + PD.L('Tap your name', '点你的名字') + '</div><div class="choice-grid">') +
        rejoin.map(function (p) { return '<button type="button" class="choice" data-claim="' + esc(p.id) + '">' + (PD.avatarHTML ? PD.avatarHTML(p, 's', { bob: false }) : '') + '<span class="choice-n">' + esc(p.name) + '</span></button>'; }).join('') +
        ('</div><div class="muted center">⬇️ ' + PD.L('New name', '新名字') + '</div></div>') : '') +
      '<form class="join-form" data-joinform="1">' +
      ('<label class="lbl" for="jcode">🔑 ' + PD.L('Room code', '房间号') + '</label>') +
      '<input id="jcode" class="code-in" data-keep="code" value="' + esc(code) + '" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text" aria-label="' + PD.L('Room code', '房间号') + '">' +
      ('<label class="lbl" for="jname">✍️ ' + PD.L('Your name', '名字') + '</label>') +
      '<input id="jname" class="name-in" data-keep="name" value="' + esc(name) + ('" maxlength="12" autocomplete="nickname" enterkeyhint="go" placeholder="' + PD.L('Name', '名字') + '" aria-label="' + PD.L('Your name', '你的名字') + '">') +
      '<div class="join-av"><div class="join-prev">' + (PD.avatarHTML ? PD.avatarHTML(me, 'm') : '') + '</div><div class="stack">' +
      (PD.avatar && PD.avatar.pickerHTML ? PD.avatar.pickerHTML(me, { compact: true }) : ('<div class="lbl">👗 ' + PD.L('Outfit', '衣服') + '</div>') + swatches(outfit)) +
      ('<button type="button" class="btn ' + (PD.avatar && PD.avatar.get('me') ? 'ghost' : 'gold') + ' wide" data-selfie="1" aria-label="' + (PD.avatar && PD.avatar.get('me') ? PD.L('Change my selfie', '换自拍') : PD.L('Add a selfie', '加一张自拍')) + '">📸 ' + (PD.avatar && PD.avatar.get('me') ? PD.L('Change selfie', '换自拍') : PD.L('Add a selfie', '加自拍')) + '</button></div></div>') +
      ('<div class="muted small-note" aria-label="' + PD.L('Your photo stays on your phone and is only sent to the big screen for tonight.', '照片留在你的手机里，只在今晚发给大屏幕。') + '">🔒 ' + PD.L('Tonight only', '只用今晚') + '</div>') +
      (msg ? '<div class="form-msg err" role="alert">' + esc(msg) + '</div>' : '') +
      (started ? ('<div class="muted" aria-label="' + PD.L('The game already started: you\'ll join at the next turn, or watch if the room is full.', '游戏已经开始：你会在下一轮加入；房间满了就先观看。') + '">⏭ ' + PD.L('Join next turn', '下一轮加入') + '</div>') : '') +
      ('<button type="submit" class="btn primary wide tall">▶ ' + PD.L('Join', '加入') + '</button>') +
      '</form></div>';
  }

  // which game's background: the rules card and play screens use that game's art
  function themeGame(v) {
    if (v.phase === 'rules' && v.rules && v.rules.game) return v.rules.game.id;
    if (v.phase === 'game' && v.game && v.game.meta) return v.game.meta.id;
    return '';
  }

  function render() {
    if (screen !== 'connecting' || who !== null) connSince = 0;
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
      over = '<div class="lost-banner" role="status">' + PD.mascot('sleepy', 'mascot xs') + '<div class="spinner" aria-hidden="true"></div><div><b>📺 ' + PD.L('Waiting for the big screen…', '等大屏幕…') + '</b><div class="muted" aria-label="' + PD.L('Room ' + esc(code) + '. Reconnecting by itself.', '房间' + esc(code) + '，正在自动重连') + '">🔑 ' + esc(code) + ' · 📶…</div></div>' +
        ('<button type="button" class="btn small" data-retry="1">🔁 ' + PD.L('Try now', '重试') + '</button></div>');
    } else if (screen === 'noroom') {
      body = '<div class="ph-center">' + PD.mascot('happy', 'mascot sm') + '<div class="ph-big">🤔 ' + PD.L('No room ', '没有房间') + esc(code) + ('</div><div class="ph-task">📺 ' + PD.L('Check the code', '核对房间号') + '</div></div>') +
        '<form class="join-form" data-codeform="1"><input class="code-in" data-keep="code" value="' + esc(code) + ('" maxlength="4" autocapitalize="characters" aria-label="' + PD.L('Room code', '房间号') + '"><button type="submit" class="btn primary wide">🔁 ' + PD.L('Try again', '重试') + '</button></form>');
    } else if (screen === 'nolib') {
      body = ('<div class="ph-center"><div class="ph-big">📶 ' + PD.L('Can\'t connect', '连不上') + '</div><div class="ph-task" aria-label="' + PD.L('The connection library didn\'t load. Check your internet, then reload.', '连接组件没加载出来。检查网络后刷新。') + '">🌐 ' + PD.L('Check internet', '检查网络') + '</div><button type="button" class="btn primary wide" data-reload="1">🔁 ' + PD.L('Reload', '刷新') + '</button></div>');
    } else if (screen === 'replaced') {
      body = ('<div class="ph-center"><div class="ph-big">📱 ' + PD.L('Opened somewhere else', '在别处打开了') + '</div><button type="button" class="btn primary wide" data-retry="1">👆 ' + PD.L('Use this phone', '用这个手机') + '</button></div>');
    } else if (screen === 'ended') {
      body = '<div class="ph-center">' + PD.mascot('celebrate', 'mascot') + ('<div class="ph-big">' + PD.L('Thanks for playing!', '新年快乐！') + '</div><div class="muted">🔒 ' + PD.L('Room closed', '房间已关') + '</div></div>');
    } else if (screen === 'join') {
      body = joinScreen();
    } else {
      body = ('<div class="ph-center"><div class="spinner" aria-hidden="true"></div><div class="ph-task">📶 ' + PD.L('Connecting', '连接中') + ' 🔑 ') + esc(code) + '</div>' +
        (who === null ? slowHelp() : '') + '</div>' +
        (who === null ? '' : joinScreen());
    }
    if (PD.theme) {
      if (view && view.me && (screen === 'live' || screen === 'lost')) PD.theme.show(view.phase, themeGame(view));
      else PD.theme.show(screen === 'ended' ? 'ended' : 'lobby');
    }
    setRegion('top', top);
    setRegion('body', body);
    setRegion('over', over);
    selfieFirst();
  }

  // Selfie first: the first time a new player reaches the join form, open the figurine editor with a
  // "First, a selfie!" prompt (camera / photo / Skip for now). Not for returning players or rejoin choices.
  var selfieAsked = false;
  function selfieFirst() {
    if (selfieAsked || !PD.avatar || !document.querySelector('[data-joinform]')) return;
    selfieAsked = true;
    if (store.id || (who || []).filter(Boolean).length || PD.avatar.get('me')) return;
    if (document.querySelector('.av-ed')) return;
    setTimeout(function () { if (document.querySelector('[data-joinform]') && !document.querySelector('.av-ed')) { readForm(); openEditor(false, true); } }, 250);
  }

  // live countdowns
  setInterval(function () {
    var els = document.querySelectorAll('[data-end]');
    var t = now();
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.hasAttribute('data-frozen')) continue;
      var s = Math.max(0, Math.ceil((+el.getAttribute('data-end') - t) / 1000));
      var txt = el.hasAttribute('data-count') ? (s > 0 ? String(s) : PD.L('Go!', '开始！')) : String(s);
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
    if (b.hasAttribute('data-reload')) {
      try { var u = new URL(location.href); u.searchParams.set('v', String(Date.now())); location.replace(u.toString()); } catch (e) { location.reload(); }
      return;
    }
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
      if (!nn) { ui.msg = PD.L('Type your name first.', '先输入名字。'); render(); return; }
      if (!PDR.cleanText(nn)) { ui.msg = PD.L('Try another word 🙂', '换个词吧 🙂'); render(); return; }
      ui.msg = ''; ui.rename = null;
      store.name = nn; saveStore();
      send({ t: 'profile', name: nn });
      render();
      return;
    }
    if (f.hasAttribute('data-joinform') || f.hasAttribute('data-codeform')) {
      var before = code;
      readForm();
      if (!PDR.validCode(code)) { msg = PD.L('Room codes are 4 letters, like ABCD.', '房间号是4个字母，比如 ABCD。'); render(); return; }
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
      if (val && !PDR.cleanText(val)) { ui.msg = PD.L('Try another word 🙂', '换个词吧 🙂'); render(); return; }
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

  function openEditor(live, intro) {
    if (!PD.avatar) return;
    var outfit = live && view ? view.me.outfit : (form.outfit || store.outfit || 'red');
    var name = live && view ? view.me.name : (form.name || store.name || '?');
    var acc = live && view ? view.me.acc : (form.acc || store.acc || 'none');
    var style = live && view ? view.me.style : (form.style || store.style || '');
    var fig = live && view ? view.me.fig : (form.fig || store.fig || '');
    PD.avatar.openEditor({ id: 'me', name: name, outfit: outfit, acc: acc, style: style, fig: fig }, {
      intro: !!intro,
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
      // EN | 中文: re-render this phone now and ask the host to word this phone's view the same way.
      PD.onLang(function (l) { send({ t: 'lang', lang: l }); render(); });
      document.addEventListener('submit', onSubmit);
      document.addEventListener('input', onInput);
      document.addEventListener('keydown', onKeyDown);
      if (PD.avatar) PD.avatar.load(['me']).then(render, render);
      if (PDR.validCode(code)) { screen = 'connecting'; connect(); }
      else { screen = 'join'; who = []; render(); }
    }
  };
})(window);
