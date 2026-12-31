/* Pass the Dumpling — game room: the host screen (TV / iPad / laptop). Runs the engine in this tab.
   Room state is kept in this tab's sessionStorage (no photos) so a refresh doesn't lose the night;
   it is cleared when the room ends or the tab closes. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  var KEY = 'ptd-host-v1';
  var app, regions, engine, transport, join, ui = {}, kind = 'peer';
  var last = { header: null, main: null, over: null }, lastSfx = -1, lastPhase = '', tries = 0, statusMsg = '', ticker = null;
  var wake = null, soundHint = false;

  function readSaved() {
    try {
      var s = sessionStorage.getItem(KEY);
      if (!s) return null;
      var st = JSON.parse(s);
      if (!st || st.v !== 1 || !st.code || st.phase === 'ended') return null;
      return st;
    } catch (e) { return null; }
  }
  function save(json) { try { sessionStorage.setItem(KEY, json); } catch (e) { /* storage full or blocked: the room still runs */ } }
  function clearSaved() { try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  function joinInfo(code) {
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    var url = base + '?room=' + code + (kind === 'local' ? '&local=1' : '');
    var short = (location.host + location.pathname.replace(/index\.html$/, '')).replace(/\/$/, '');
    return {
      url: url, short: short,
      qr: PDR.qr.svg(url, { px: 84, margin: 2, label: PD.L('QR code to join room ', '扫码加入房间') + code }),
      qrBig: PDR.qr.svg(url, { px: 300, margin: 3, label: PD.L('QR code to join room ', '扫码加入房间') + code })
    };
  }

  function boot(code, resume) {
    if (engine) { engine.destroy(); engine = null; }
    if (transport) { transport.close(); transport = null; }
    join = joinInfo(code);
    engine = PDR.createHost({
      code: code, resume: resume, save: save,
      onAvatar: function (id, data) { if (PD.avatar) PD.avatar.setTemp(id, data); schedule(); },
      onChange: schedule
    });
    var T = PDR.transport[kind] || PDR.transport.peer;
    statusMsg = PD.L('Opening the room…', '正在开房间…');
    transport = T.host(code, {
      onConnection: function (conn) { engine.attach(conn); },
      onStatus: function (s, detail) {
        if (s === 'open') { statusMsg = ''; tries = 0; }
        else if (s === 'taken') {
          if (resume) { statusMsg = PD.L('Reopening room ' + code + '…', '正在重开房间' + code + '…'); setTimeout(function () { boot(code, engine.state()); }, 3000); }
          else if (++tries < 6) { boot(PDR.newCode(), null); return; }
          else statusMsg = PD.L('Couldn\'t open a room. Check the internet and reload.', '开不了房间。请检查网络后刷新。');
        } else if (s === 'reconnecting') statusMsg = PD.L('Reconnecting to the internet…', '正在重新连网…');
        else if (s === 'offline') statusMsg = PD.L('No internet. Phones that are in keep playing; new phones can\'t join until it\'s back.', '没有网络。已加入的手机可以继续玩，新手机要等网络恢复才能加入。');
        else if (s === 'nolib') statusMsg = PD.L('Couldn\'t load the connection library. Check the internet and reload.', '连接组件加载失败。请检查网络后刷新。');
        else if (s === 'error') statusMsg = PD.L('Connection problem (' + (detail || 'unknown') + '). Reload if phones can\'t join.', '连接出问题了（' + (detail || '未知') + '）。手机加不进来就刷新。');
        schedule();
      }
    });
    schedule();
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (root.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () { queued = false; render(); });
  }

  function setRegion(name, html) {
    if (last[name] === html) return false;
    last[name] = html;
    regions[name].innerHTML = html;
    return true;
  }

  // ---------- laptop / TV fit ----------
  // The host screen is a landscape laptop or TV browser. Main game screens are designed to fit 1280x720 at full
  // size; if one still runs taller (a long rules card, 12 players), shrink that screen a little (CSS zoom, never
  // below 0.78) instead of scrolling. Portrait or narrow screens (a phone as host) just scroll as before.
  var FIT_MIN = 0.78;
  function wideScreen() {
    var w = root.innerWidth || 0, h = root.innerHeight || 0;
    return w >= 1000 && w > h;
  }
  function fitMain() {
    var m = regions && regions.main, box = m && m.firstElementChild;
    if (!box || !box.style) return;
    box.style.zoom = '';
    if (!wideScreen() || !(m.clientHeight > 0)) return;
    var z = 1;
    for (var i = 0; i < 6 && m.scrollHeight > m.clientHeight + 2 && z > FIT_MIN; i++) {
      z = Math.max(FIT_MIN, Math.floor(z * Math.min(0.97, m.clientHeight / m.scrollHeight) * 100) / 100);
      box.style.zoom = String(z);
    }
  }
  // If a reveal list still runs past the panel after the fit, bring the item just revealed (the game marks it
  // .pop, or .new for a guess card) into view, inside its own scroll box or the main area. Display only.
  function showNewest() {
    var m = regions && regions.main;
    if (!m || !m.querySelectorAll) return;
    try {
      var all = m.querySelectorAll('.pop, .new');
      var el = all.length ? all[all.length - 1] : null;
      if (!el || !el.scrollIntoView) return;
      var calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm ? 'auto' : 'smooth' }); // no-op when it already shows
    } catch (e) { /* old browser or fake DOM: the panel still scrolls by hand */ }
  }
  var fitQueued = false;
  function fitSoon() {
    if (fitQueued) return;
    fitQueued = true;
    setTimeout(function () { fitQueued = false; fitMain(); showNewest(); }, 60);
  }

  // ---------- full screen (needs a click; some browsers refuse it, which is fine) ----------
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function toggleFullscreen() {
    try {
      var el = document.documentElement, p = null;
      if (fsElement()) p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (el.requestFullscreen) p = el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) p = el.webkitRequestFullscreen();
      else { statusMsg = PD.L('This browser has no full screen button. Try F11 (Windows) or Ctrl+Cmd+F (Mac).', '这个浏览器没有全屏按钮。试试 F11（Windows）或 Ctrl+Cmd+F（Mac）。'); schedule(); return; }
      if (p && p.catch) p.catch(function () { statusMsg = PD.L('Full screen was blocked. Try F11 (Windows) or Ctrl+Cmd+F (Mac).', '全屏被挡住了。试试 F11（Windows）或 Ctrl+Cmd+F（Mac）。'); schedule(); setTimeout(function () { statusMsg = ''; schedule(); }, 6000); });
    } catch (e) { /* not allowed here: the screen still works in a window */ }
  }
  function onFsChange() { document.body.classList.toggle('is-fs', !!fsElement()); fitSoon(); }

  function render() {
    if (!engine) return;
    var v = engine.hostView();
    PD.sound = v.settings.sound !== false;
    var R = PDR.makeR(v, { ui: ui, side: 'host', join: join });
    if (PD.theme) PD.theme.show(v.phase, v.phase === 'rules' && v.rules && v.rules.game ? v.rules.game.id : v.phase === 'game' && v.game && v.game.meta ? v.game.meta.id : '');
    var out = PDR.hostScreen(v, R);
    var changed = setRegion('header', out.header);
    if (setRegion('main', out.main) || changed) fitSoon();
    var banner = statusMsg || (soundHint && PD.sound ? PD.L('Tap the screen for sound 🔊', '点一下屏幕开声音') : '');
    setRegion('over', out.over + (banner ? '<div class="status-banner' + (statusMsg ? '' : ' sound-hint') + '" role="status">' + PD.esc(banner) + '</div>' : ''));
    if (lastSfx >= 0 && v.sfx.seq !== lastSfx && v.sfx.name) PD.sfx(v.sfx.name);
    lastSfx = v.sfx.seq;
    if (v.phase !== lastPhase) {
      if (v.phase === 'winner') confetti();
      if (v.phase === 'ended') { clearSaved(); }
      lastPhase = v.phase;
      try { regions.main.scrollTop = 0; } catch (e) { /* ignore */ }
    }
    tickTimers();
  }

  var lastTickSec = {};
  function tickTimers() {
    var els = document.querySelectorAll('[data-end]');
    var t = Date.now();
    var flips = document.querySelectorAll('[data-flip-at]'); // rules card: page 2 shows itself 12 s before the start
    for (var f = 0; f < flips.length; f++) {
      var on = t >= +flips[f].getAttribute('data-flip-at');
      if (flips[f].classList.contains('flip') !== on) { flips[f].classList.toggle('flip', on); fitSoon(); }
    }
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.hasAttribute('data-frozen')) continue;
      var end = +el.getAttribute('data-end');
      var s = Math.max(0, Math.ceil((end - t) / 1000));
      if (el.hasAttribute('data-count')) { var txt = s > 0 ? String(s) : PD.L('Go!', '开始！'); if (el.textContent !== txt) { el.textContent = txt; PD.sfx(s > 0 ? 'tick' : 'good'); } continue; }
      if (el.textContent !== String(s)) el.textContent = String(s);
      el.classList.toggle('low', s <= 5);
      var wb = el.closest ? el.closest('[data-warnbox]') : null;
      if (wb) wb.classList.toggle('warn', s <= +wb.getAttribute('data-warnbox'));
      if (el.hasAttribute('data-tick') && s <= 5 && s > 0) {
        var k = end + ':' + s;
        if (!lastTickSec[k]) { lastTickSec[k] = 1; PD.sfx('tick'); }
      }
    }
  }

  function confetti() {
    try { if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { /* ignore */ }
    var box = document.createElement('div');
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    var colors = ['#E2A93B', '#C8102E', '#2A9C7D', '#F7E3B5', '#FFE1E9'], h = ''; // lucky gold + red, jade, blush
    for (var i = 0; i < 90; i++) {
      h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + colors[i % colors.length] + ';animation-duration:' + (2.6 + Math.random() * 2.4).toFixed(2) + 's;animation-delay:' + (Math.random() * 1.4).toFixed(2) + 's"></i>';
    }
    box.innerHTML = h;
    document.body.appendChild(box);
    setTimeout(function () { try { box.parentNode.removeChild(box); } catch (e) { /* ignore */ } }, 7000);
  }

  function wakeLock() {
    try {
      if (navigator.wakeLock && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then(function (w) { wake = w; }, function () { /* not allowed: fine */ });
      }
    } catch (e) { /* ignore */ }
  }

  function onClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-act],[data-local]') : null;
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-local')) {
      var k = b.getAttribute('data-local'), val = b.getAttribute('data-v') || '';
      if (k === 'newroom') { clearSaved(); location.href = location.pathname + '?host=1' + (kind === 'local' ? '&local=1' : ''); return; }
      if (k === 'fullscreen') { toggleFullscreen(); return; }
      ui[k] = val || null;
      PD.sfx('tap');
      render();
      return;
    }
    var a = b.getAttribute('data-act'), v = b.getAttribute('data-v') || '';
    PD.sfx('tap');
    if (a === 'end') { ui.menu = null; }
    engine.act(PDR.HOST, a, v);
  }

  PDR.hostApp = {
    start: function (opts) {
      opts = opts || {};
      kind = opts.kind || 'peer';
      document.body.className = 'host';
      app = document.getElementById('app');
      app.innerHTML = '<header id="hh"></header><main id="hm" tabindex="-1"></main><div id="ho"></div>';
      regions = { header: document.getElementById('hh'), main: document.getElementById('hm'), over: document.getElementById('ho') };
      document.addEventListener('click', onClick);
      PD.onLang(function () { if (engine) join = joinInfo(engine.code()); render(); fitSoon(); });
      document.addEventListener('fullscreenchange', onFsChange);
      document.addEventListener('webkitfullscreenchange', onFsChange);
      if (!(document.documentElement && (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen))) document.body.className += ' no-fs';
      if (root.addEventListener) root.addEventListener('resize', fitSoon);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wakeLock(); schedule(); } });
      wakeLock();
      ticker = setInterval(tickTimers, 200);
      if (!opts.fromClick) {
        soundHint = true;
        document.addEventListener('pointerdown', function off() { soundHint = false; document.removeEventListener('pointerdown', off); schedule(); });
        setTimeout(function () { if (soundHint) { soundHint = false; schedule(); } }, 8000); // the hint goes away by itself after 8 s
      }
      var saved = opts.fresh ? null : readSaved();
      boot(saved ? saved.code : PDR.newCode(), saved);
    },
    engine: function () { return engine; }
  };
})(window);
