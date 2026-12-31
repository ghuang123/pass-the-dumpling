/* Pass the Dumpling — Jade Garden scenery (decoration only, never a button).
   The shell (host screen, phone, landing; app.js in the one-phone version) calls
     PD.theme.set({ bg: 'lobby' | 'home' | <game id>, phase: '<phase>', celebrate: true|false })
   and this file sets body[data-bg|data-phase|data-celebrate] and paints, behind everything:
     1. the watercolor background for that screen (art/bg-<bg>-laptop.png when the window is wide,
        art/bg-<bg>-phone.png when it is tall), cover-fit, cross-faded, under a light ivory veil;
     2. a few slow-drifting watercolor pieces (blossom branch, koi + lotus, bamboo cloud): max 6 on a
        phone-sized window, 10 on a laptop;
     3. on celebration screens only: lucky charms + gold sparkles.
   Floating pieces and sparkles are never created under prefers-reduced-motion (CSS hides them too).
   No game logic here. Same file in both versions (room: js/theme.js, one-phone: theme.js). */
(function (root) {
  'use strict';
  var PD = root.PD = root.PD || {};
  var BGS = ['home', 'lobby', 'mostlikely', 'forehead', 'charades', 'threeways', 'hum', 'guess', 'funny', 'fakefacts'];
  var FLOATS = ['blossom-branch', 'koi-lotus', 'bamboo-cloud'];
  var ART = 'art/';
  var cur = { bg: '', phase: '', celebrate: false, wide: null };
  var scene = null, layers = [], front = 0, floatsEl = null, celeEl = null, floatsFor = '';

  function doc() { return typeof document !== 'undefined' ? document : null; }
  function reduced() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function isWide() {
    var w = +root.innerWidth || 0, h = +root.innerHeight || 0;
    return w > 0 && h > 0 ? (w > h && w >= 700) : false;
  }
  function attr(el, k, v) { try { if (v == null || v === '') el.removeAttribute(k); else el.setAttribute(k, v); } catch (e) { /* fake DOM */ } }

  function build() {
    var d = doc();
    if (scene || !d || !d.body || !d.createElement) return scene;
    try {
      scene = d.createElement('div');
      scene.id = 'jg-scene';
      attr(scene, 'aria-hidden', 'true');
      scene.innerHTML = '<div class="jg-art"></div><div class="jg-art"></div><div class="jg-veil"></div><div class="jg-floats"></div><div class="jg-cele"></div>';
      if (d.body.insertBefore && d.body.firstChild !== undefined) d.body.insertBefore(scene, d.body.firstChild || null);
      else if (d.body.appendChild) d.body.appendChild(scene);
      var kids = scene.children || [];
      layers = [kids[0], kids[1]].filter(Boolean);
      floatsEl = kids[3] || null;
      celeEl = kids[4] || null;
      if (root.addEventListener) root.addEventListener('resize', onResize);
    } catch (e) { scene = null; }
    return scene;
  }

  function paintBg() {
    if (!layers.length || !cur.bg) return;
    var url = ART + 'bg-' + cur.bg + '-' + (cur.wide ? 'laptop' : 'phone') + '.png';
    var on = layers[front];
    if (on && on._url === url) return;
    var next = layers.length > 1 ? layers[1 - front] : on;
    try {
      next.style.backgroundImage = 'url("' + url + '")';
      next._url = url;
      if (next !== on) {
        next.classList.add('on');
        if (on) on.classList.remove('on');
        front = 1 - front;
      } else next.classList.add('on');
    } catch (e) { /* ignore */ }
  }

  function rand(a, b) { return a + Math.random() * (b - a); }
  function paintFloats() {
    if (!floatsEl) return;
    var key = (cur.wide ? 'w' : 'n') + (reduced() ? 'r' : '');
    if (floatsFor === key) return;
    floatsFor = key;
    if (reduced()) { floatsEl.innerHTML = ''; return; }
    var n = cur.wide ? 10 : 6, h = '';
    for (var i = 0; i < n; i++) {
      var k = FLOATS[i % FLOATS.length];
      // spread across the width in bands so pieces don't pile up; the middle band stays sparse
      var left = ((i * 0.618) % 1) * 100;
      var size = cur.wide ? rand(90, 160) : rand(64, 108);
      var dur = rand(34, 58), delay = -rand(0, dur);
      h += '<img class="jg-float f-' + k + '" src="' + ART + k + '.png" alt="" draggable="false" style="left:' + left.toFixed(1) + '%;width:' + size.toFixed(0) +
        'px;animation-duration:' + dur.toFixed(1) + 's,' + (dur / 4).toFixed(1) + 's;animation-delay:' + delay.toFixed(1) + 's,' + (delay / 3).toFixed(1) + 's">';
    }
    floatsEl.innerHTML = h;
  }

  function paintCele() {
    if (!celeEl) return;
    var want = cur.celebrate && !reduced();
    if (!want) { if (celeEl._on) { celeEl.innerHTML = ''; celeEl._on = false; } return; }
    if (celeEl._on) return;
    celeEl._on = true;
    var h = '<img class="jg-charms l" src="' + ART + 'lucky-charms.png" alt="" draggable="false"><img class="jg-charms r" src="' + ART + 'lucky-charms.png" alt="" draggable="false">';
    var n = cur.wide ? 16 : 9;
    for (var i = 0; i < n; i++) {
      h += '<i class="jg-spark" style="left:' + rand(3, 97).toFixed(1) + '%;top:' + rand(4, 70).toFixed(1) + '%;width:' + rand(8, 18).toFixed(0) + 'px;animation-delay:' + (-rand(0, 2.4)).toFixed(2) + 's"></i>';
    }
    celeEl.innerHTML = h;
  }

  function onResize() {
    var w = isWide();
    if (w === cur.wide) return;
    cur.wide = w;
    paintBg(); paintFloats(); celeEl && (celeEl._on = false); paintCele();
  }

  function set(o) {
    o = o || {};
    var d = doc();
    if (!d || !d.body) return;
    var bg = BGS.indexOf(o.bg) >= 0 ? o.bg : 'home';
    var phase = String(o.phase || '');
    var cele = !!o.celebrate;
    var wide = isWide();
    if (bg === cur.bg && phase === cur.phase && cele === cur.celebrate && wide === cur.wide && scene) return;
    cur.bg = bg; cur.phase = phase; cur.celebrate = cele; cur.wide = wide;
    attr(d.body, 'data-bg', bg);
    attr(d.body, 'data-phase', phase);
    attr(d.body, 'data-celebrate', cele ? '1' : '');
    build();
    paintBg(); paintFloats(); paintCele();
  }

  // Which background a screen uses. phase: the shell's phase; gameId: the game on screen (rules or play).
  function bgFor(phase, gameId) {
    if (phase === 'lobby' || phase === 'join' || phase === 'setup') return 'lobby';
    if ((phase === 'rules' || phase === 'game' || phase === 'playing') && BGS.indexOf(gameId) >= 0) return gameId;
    return 'home';
  }
  var CELEBRATE = ['results', 'board', 'reveal', 'winner', 'wall'];

  PD.theme = {
    set: set,
    bgFor: bgFor,
    isCelebration: function (phase) { return CELEBRATE.indexOf(phase) >= 0; },
    // one call for a shell: picks the background and the celebration flag from the phase
    show: function (phase, gameId) { set({ bg: bgFor(phase, gameId), phase: phase, celebrate: CELEBRATE.indexOf(phase) >= 0 }); },
    BGS: BGS
  };
})(typeof window !== 'undefined' ? window : globalThis);
