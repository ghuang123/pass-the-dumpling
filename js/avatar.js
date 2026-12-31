/* Pass the Dumpling 传饺子 — selfie bobblehead avatars (copied from the one-phone avatar.js).
   Game room changes: setTemp() keeps another player's head in memory only (never IndexedDB),
   and the host screen never calls load(), so it stores nothing.
   A round head cut from a selfie (manual round crop, all on the phone) sits on a
   little cartoon body. Photos live in IndexedDB ('ptd-room-avatars', separate from the one-phone game's store), never in localStorage.
   Loads after core.js. Plain browser JS, no modules, no network. */
(function () {
  'use strict';

  var PD = window.PD;
  if (!PD) return;
  var esc = PD.esc || function (s) { return String(s == null ? '' : s); };

  var INK = '#2a1410';
  var OUTFITS = {
    red:      { c: '#f26b5e', en: 'Red',      zh: '红' },
    gold:     { c: '#f7c948', en: 'Gold',     zh: '金' },
    jade:     { c: '#4cc39a', en: 'Jade',     zh: '玉' },
    pink:     { c: '#ff9fb8', en: 'Pink',     zh: '粉' },
    sky:      { c: '#7cc4f2', en: 'Sky',      zh: '蓝' },
    lavender: { c: '#b9a3f0', en: 'Lavender', zh: '紫' }
  };
  var OUTFIT_KEYS = ['red', 'gold', 'jade', 'pink', 'sky', 'lavender'];
  var ACCS = {
    none:    { en: 'None',      zh: '无' },
    scarf:   { en: 'Red scarf', zh: '红围巾' },
    lantern: { en: 'Lantern',   zh: '灯笼' },
    orange:  { en: 'Mandarin',  zh: '橘子' }
  };
  var ACC_KEYS = ['none', 'scarf', 'lantern', 'orange'];
  var SIZES = { s: 40, m: 72, l: 160, xl: 240 };
  var HEAD_PX = 256;
  var MAX_DATAURL = 60 * 1024; // characters of the data URL

  // ---------- small helpers ----------
  function hash(s) {
    s = String(s || '');
    var h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function defaultOutfit(id) { return OUTFIT_KEYS[hash(id) % OUTFIT_KEYS.length]; }
  function initialOf(name) {
    name = String(name || '').trim();
    var m = /[\u3400-\u9fff\uf900-\ufaff]/.exec(name);
    if (m) return m[0];
    var chars = Array.from ? Array.from(name) : name.split('');
    return chars.length ? chars[0].toUpperCase() : '?';
  }
  function pastel(hex) { return PD.pastel ? PD.pastel(hex, 0.6) : '#fff1e8'; }
  function validSrc(src) { return typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(src); }

  // Copy valid avatar fields from a stored player into a clean one (used by app sanitize).
  function cleanMeta(from, to) {
    to = to || {};
    if (from && OUTFITS[from.outfit]) to.outfit = from.outfit;
    if (from && ACCS[from.acc] && from.acc !== 'none') to.acc = from.acc;
    return to;
  }

  // ---------- storage: IndexedDB + memory cache ----------
  var cache = {};          // id -> data URL
  var mode = 'loading';    // loading | idb | memory
  var db = null;
  var whyMemory = '';

  function useMemory(why) {
    mode = 'memory'; db = null;
    whyMemory = why && why.message ? String(why.message) : String(why || '');
  }
  function openDb() {
    return new Promise(function (resolve, reject) {
      try {
        var idb = window.indexedDB;
        if (!idb) { reject(new Error('no indexedDB')); return; }
        var req = idb.open('ptd-room-avatars', 1);
        req.onupgradeneeded = function () {
          try { var d = req.result; if (!d.objectStoreNames.contains('avatars')) d.createObjectStore('avatars', { keyPath: 'id' }); } catch (e) { /* ignore */ }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('open failed')); };
        req.onblocked = function () { reject(new Error('blocked')); };
      } catch (e) { reject(e); }
    });
  }
  function tx(modeRw, fn) {
    return new Promise(function (resolve, reject) {
      try {
        var t = db.transaction('avatars', modeRw);
        var r = fn(t.objectStore('avatars'));
        t.oncomplete = function () { resolve(r && 'result' in r ? r.result : undefined); };
        t.onerror = function () { reject(t.error || new Error('tx failed')); };
        t.onabort = function () { reject(t.error || new Error('tx aborted')); };
      } catch (e) { reject(e); }
    });
  }

  var loading = null;
  // Load every saved head into the cache. keepIds (optional): drop heads of players no longer listed.
  function load(keepIds) {
    if (loading) return loading;
    var settled = false;
    loading = new Promise(function (resolve) {
      var guard = setTimeout(function () { if (!settled) { settled = true; useMemory('timeout'); resolve(); } }, 4000);
      openDb().then(function (d) {
        db = d;
        return tx('readonly', function (st) { return st.getAll(); });
      }).then(function (rows) {
        if (settled) return;
        settled = true; clearTimeout(guard);
        mode = 'idb';
        var keep = null;
        if (Array.isArray(keepIds)) { keep = {}; keepIds.forEach(function (k) { keep[k] = true; }); }
        var drop = [];
        (rows || []).forEach(function (r) {
          if (!r || !r.id) return;
          if (keep && !keep[r.id]) { drop.push(r.id); return; }
          if (validSrc(r.data) && !cache[r.id]) cache[r.id] = r.data;
        });
        if (drop.length) tx('readwrite', function (st) { drop.forEach(function (id) { st['delete'](id); }); }).catch(function () { /* ignore */ });
        Object.keys(cache).forEach(refreshDom);
        resolve();
      }).catch(function (e) {
        if (settled) return;
        settled = true; clearTimeout(guard);
        useMemory(e);
        resolve();
      });
    });
    return loading;
  }

  function get(id) { return cache[id] || ''; }
  // Save a head. Resolves true when kept on the phone, false when kept for this session only.
  function set(id, dataUrl) {
    if (!id || !validSrc(dataUrl)) return Promise.resolve(false);
    cache[id] = dataUrl;
    refreshDom(id);
    var ready = loading || Promise.resolve();
    return ready.then(function () {
      if (mode !== 'idb' || !db) return false;
      return tx('readwrite', function (st) { return st.put({ id: id, data: dataUrl, t: Date.now() }); })
        .then(function () { return true; }, function (e) { useMemory(e); return false; });
    });
  }
  function remove(id) {
    if (!id) return;
    delete cache[id];
    refreshDom(id);
    if (mode === 'idb' && db) tx('readwrite', function (st) { return st['delete'](id); }).catch(function () { /* ignore */ });
  }
  function persistent() { return mode === 'idb'; }
  // Game room: keep a head in memory for this session only (other players' heads, host screen).
  function setTemp(id, dataUrl) {
    if (!id) return;
    if (!dataUrl) delete cache[id];
    else if (validSrc(dataUrl) && dataUrl.length <= MAX_DATAURL * 1.4) cache[id] = dataUrl;
    else return;
    refreshDom(id);
  }

  // ---------- drawing ----------
  function metaFor(player) {
    player = player || {};
    var full = null;
    try { if (typeof api.lookup === 'function' && player.id != null) full = api.lookup(player.id); } catch (e) { full = null; }
    var p = full || player;
    var outfit = OUTFITS[p.outfit] ? p.outfit : defaultOutfit(p.id || p.name);
    var acc = ACCS[p.acc] ? p.acc : 'none';
    return { id: p.id || '', name: p.name || player.name || '', outfit: outfit, acc: acc };
  }

  function bodySvg(outfit, acc) {
    var c = OUTFITS[outfit].c;
    var s = '<svg class="av-body" viewBox="0 0 100 115" aria-hidden="true" focusable="false">' +
      '<ellipse cx="50" cy="111" rx="25" ry="3.6" fill="rgba(42,20,16,.15)"/>' +
      // feet
      '<ellipse cx="40" cy="105.5" rx="8.5" ry="5" fill="' + INK + '"/>' +
      '<ellipse cx="60" cy="105.5" rx="8.5" ry="5" fill="' + INK + '"/>' +
      // tiny arms
      '<ellipse cx="25" cy="82" rx="6" ry="9.5" transform="rotate(32 25 82)" fill="' + c + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<ellipse cx="75" cy="82" rx="6" ry="9.5" transform="rotate(-32 75 82)" fill="' + c + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="20.5" cy="89" r="3.6" fill="#ffe2cf" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<circle cx="79.5" cy="89" r="3.6" fill="#ffe2cf" stroke="' + INK + '" stroke-width="2.2"/>' +
      // chubby body
      '<path d="M33 63 Q50 57 67 63 Q78 79 74.5 95 Q72 104 50 104 Q28 104 25.5 95 Q22 79 33 63 Z" fill="' + c + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M31 90 Q33 99 42 101" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>' +
      // tang-suit placket with two little knot buttons
      '<path d="M50 70 V101" stroke="' + INK + '" stroke-width="1.6" opacity=".35"/>' +
      '<circle cx="50" cy="78" r="2.4" fill="#f5b301" stroke="' + INK + '" stroke-width="1.3"/>' +
      '<circle cx="50" cy="88" r="2.4" fill="#f5b301" stroke="' + INK + '" stroke-width="1.3"/>';
    if (acc === 'scarf') {
      s += '<path d="M33 64 Q50 72 67 64 L68 71 Q50 79 32 71 Z" fill="#e23b2e" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M57 73 L63 90 L54 88 Z" fill="#e23b2e" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M56 89 L58 92 M60 89.5 L61.5 93" stroke="#f5b301" stroke-width="1.6" stroke-linecap="round"/>';
    } else if (acc === 'lantern') {
      s += '<path d="M80 86 Q84 80 87 84" stroke="' + INK + '" stroke-width="1.8" fill="none"/>' +
        '<rect x="82" y="83.5" width="10" height="3.4" rx="1.2" fill="#f5b301" stroke="' + INK + '" stroke-width="1.5"/>' +
        '<ellipse cx="87" cy="94" rx="8.5" ry="8.6" fill="#e23b2e" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<path d="M87 86 V102 M82.5 87.5 Q80 94 82.5 100.5 M91.5 87.5 Q94 94 91.5 100.5" stroke="#ffd75e" stroke-width="1.3" fill="none"/>' +
        '<rect x="82" y="101.5" width="10" height="3.4" rx="1.2" fill="#f5b301" stroke="' + INK + '" stroke-width="1.5"/>' +
        '<path d="M87 105 V111" stroke="#f5b301" stroke-width="2" stroke-linecap="round"/>';
    } else if (acc === 'orange') {
      s += '<circle cx="15" cy="95" r="8.4" fill="#ff9a1f" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<circle cx="12" cy="92" r="2" fill="#fff" opacity=".7"/>' +
        '<path d="M15 86.8 q4 -6 9 -3 q-4 5 -9 3 z" fill="#2fae6a" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>';
    }
    return s + '</svg>';
  }

  function crownSvg() {
    return '<svg class="av-crown" viewBox="0 0 60 36" aria-hidden="true" focusable="false">' +
      '<path d="M6 32 L4 10 L18 20 L30 4 L42 20 L56 10 L54 32 Z" fill="#f5b301" stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<circle cx="30" cy="22" r="4" fill="#e23b2e" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="4" cy="9" r="3.4" fill="#fff8ec" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="30" cy="4" r="3.4" fill="#fff8ec" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="56" cy="9" r="3.4" fill="#fff8ec" stroke="' + INK + '" stroke-width="2"/></svg>';
  }

  function headInner(m) {
    var src = get(m.id);
    if (src) return '<img class="av-photo" alt="" src="' + esc(src) + '" draggable="false">';
    // initial drawn with CSS (attr) so it stays out of the page text
    return '<span class="av-init" data-init="' + esc(initialOf(m.name)) + '"></span>';
  }

  /**
   * PD.avatarHTML(player, size, opts)
   * size: 's' (40px) | 'm' (72px) | 'l' (160px) | 'xl' (240px) | a number of px (width).
   * opts: { crown: bool, bob: bool (default on for m/l/xl), label: bool (role=img with the name) }
   */
  function avatarHTML(player, size, opts) {
    opts = opts || {};
    var m = metaFor(player);
    var px = typeof size === 'number' ? size : (SIZES[size] || SIZES.m);
    px = Math.max(24, Math.min(320, Math.round(px)));
    var sizeCls = typeof size === 'string' && SIZES[size] ? size : (px <= 48 ? 's' : px <= 100 ? 'm' : px <= 190 ? 'l' : 'xl');
    var bob = opts.bob != null ? !!opts.bob : sizeCls !== 's';
    var c = OUTFITS[m.outfit].c;
    var delay = -((hash(m.id || m.name) % 2400) / 1000).toFixed(2);
    var style = 'font-size:' + (px / 10).toFixed(2) + 'px;--av-c:' + c + ';--av-bg:' + pastel(c) + ';--av-d:' + delay + 's';
    return '<span class="av av-' + sizeCls + (bob ? ' av-bob' : '') + (opts.crown ? ' av-crowned' : '') + (get(m.id) ? ' av-has' : '') + (opts.cls ? ' ' + esc(opts.cls) : '') +
      '" data-avid="' + esc(m.id) + '" data-avname="' + esc(m.name) + '" style="' + esc(style) + '"' +
      (opts.label ? ' role="img" aria-label="' + esc(m.name) + '"' : ' aria-hidden="true"') + '>' +
      bodySvg(m.outfit, m.acc) +
      '<span class="av-head">' + headInner(m) + (opts.crown ? crownSvg() : '') + '</span>' +
      '</span>';
  }

  // Update every avatar of this player already on screen (after a load or a save).
  function refreshDom(id) {
    try {
      if (!id || !document.querySelectorAll) return;
      var safe = String(id).replace(/["\\]/g, '');
      var els = document.querySelectorAll('.av[data-avid="' + safe + '"]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var head = el.querySelector('.av-head');
        if (!head) continue;
        var crown = el.classList.contains('av-crowned') ? crownSvg() : '';
        var m = metaFor({ id: id, name: el.getAttribute('data-avname') || '' });
        head.innerHTML = headInner(m) + crown;
        if (get(id)) el.classList.add('av-has'); else el.classList.remove('av-has');
      }
    } catch (e) { /* ignore */ }
  }

  // ---------- styles (injected once, so styles.css stays untouched) ----------
  PD.css('pd-avatar',
    '.av{position:relative;display:inline-block;flex:0 0 auto;width:10em;height:11.5em;vertical-align:middle;line-height:1;-webkit-user-select:none;user-select:none;}' +
    '.av-body{position:absolute;left:0;top:0;width:10em;height:11.5em;display:block;overflow:visible;}' +
    '.av-head{position:absolute;left:1.7em;top:0;width:6.6em;height:6.6em;border-radius:50%;background:var(--av-bg,#ffe9e3);' +
      'box-shadow:0 0 0 .24em ' + INK + ',0 .32em 0 .24em rgba(42,20,16,.14);transform-origin:50% 92%;display:flex;align-items:center;justify-content:center;}' +
    '.av-photo{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;pointer-events:none;}' +
    '.av-init::before{content:attr(data-init);font-family:var(--font-head,system-ui);font-weight:700;font-size:3.4em;color:' + INK + ';line-height:1;}' +
    '.av-head::after{content:"";position:absolute;left:14%;top:10%;width:22%;height:13%;border-radius:50%;background:rgba(255,255,255,.55);transform:rotate(-30deg);pointer-events:none;}' +
    '.av-has .av-head::after{opacity:.35;}' +
    '.av-crown{position:absolute;left:50%;top:-2.6em;width:3.8em;height:auto;transform:translateX(-50%) rotate(-6deg);overflow:visible;}' +
    '.av-crowned{margin-top:2.4em;}' +
    '.av-bob .av-head{animation:av-bob 2.4s ease-in-out infinite;animation-delay:var(--av-d,0s);}' +
    '@keyframes av-bob{0%,100%{transform:translateY(0) rotate(-4deg);}50%{transform:translateY(.28em) rotate(4deg);}}' +
    '@media (prefers-reduced-motion: reduce){.av-bob .av-head{animation:none;}}' +
    // places in the app
    '.av-btn{-webkit-appearance:none;appearance:none;position:relative;border:0;background:var(--peach,#ffe9e3);border-radius:18px;padding:4px 6px 2px;flex:0 0 auto;min-width:56px;min-height:56px;display:inline-flex;align-items:flex-end;justify-content:center;cursor:pointer;}' +
    '.av-btn .av-cam{position:absolute;right:-4px;bottom:-4px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px ' + INK + ';display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;}' +
    '.av-btn:active{transform:translateY(2px);}' +
    '.players-list .av-btn .seat{position:absolute;left:-6px;top:-6px;width:24px;height:24px;flex:none;font-size:13px;margin:0;z-index:1;box-shadow:0 0 0 2px #fff;}' +
    '.av-hint{font-size:15px;font-weight:700;color:var(--ink-soft,#6b4a3e);}' +
    '.has-av .av{margin:-6px 8px -6px -10px;}' +
    '.chip.has-av,.pts-chip.has-av{display:inline-flex;align-items:center;justify-content:center;}' +
    '.bar-row .bname .av{margin:-6px 0;}' +
    '.reveal-row .av{margin:-8px 0;}' +
    '.spin-who.with-av{display:flex;align-items:center;justify-content:center;gap:12px;text-align:left;}' +
    '.spin-who.with-av .name{font-size:36px;}' +
    '.pd-cover-av{margin:0 auto 6px;filter:drop-shadow(0 8px 14px rgba(40,6,3,.35));}' +
    '.pd-cover.has-photo .pd-cover-av{margin-bottom:0;}.pd-cover.has-photo .pd-cover-av .av{font-size:8.5px;}' +
    '.pd-cover.has-photo:has(.pd-cover-av) .pd-cover-photo img{max-height:26vh;}' +
    '.win-avs{display:flex;justify-content:center;align-items:flex-end;gap:10px;flex-wrap:wrap;}' +
    '.pod .av{margin-bottom:-4px;}' +
    // editor
    '.av-ed{background:rgba(42,20,16,.45);z-index:700;display:flex;align-items:flex-end;justify-content:center;padding:calc(var(--safe-t,0px) + 12px) 0 0;}' +
    '.av-ed-card{background:var(--paper,#fff8ec);color:' + INK + ';width:100%;max-width:480px;max-height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;border-radius:28px 28px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:10px;box-shadow:0 -10px 30px rgba(42,20,16,.25);}' +
    '.av-ed-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}' +
    '.av-ed-top .title{font-size:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.av-ed-x{-webkit-appearance:none;appearance:none;border:0;width:48px;height:48px;border-radius:16px;background:var(--blush,#ffd6e0);color:var(--red-dark,#b8261b);font-size:26px;font-weight:800;flex:0 0 48px;}' +
    '.av-ed-prev{display:flex;justify-content:center;padding:6px 0 2px;}' +
    '.av-file{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;}' +
    '.av-file input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer;}' +
    '.av-file-row{display:flex;gap:10px;}.av-file-row .btn{flex:1 1 0;min-width:0;font-size:17px;padding-left:8px;padding-right:8px;}' +
    '.av-sec{font-weight:800;font-size:17px;margin-top:4px;}' +
    '.av-swatches{display:flex;gap:10px;flex-wrap:wrap;}' +
    '.av-sw{-webkit-appearance:none;appearance:none;width:48px;height:48px;border-radius:50%;border:3px solid ' + INK + ';box-shadow:0 3px 0 rgba(42,20,16,.2);padding:0;}' +
    '.av-sw[aria-pressed="true"]{box-shadow:0 0 0 4px #fff,0 0 0 7px ' + INK + ';}' +
    '.av-accs{display:flex;gap:8px;flex-wrap:wrap;}' +
    '.av-acc{min-height:48px;font-size:16px;padding:6px 14px;}' +
    '.av-msg{font-size:15px;font-weight:700;color:var(--ink-soft,#6b4a3e);min-height:1em;}' +
    '.av-small{font-size:14px;color:var(--ink-soft,#6b4a3e);font-weight:600;}' +
    '.av-stage{position:relative;width:min(100%,330px,46vh);margin:0 auto;aspect-ratio:1/1;border-radius:24px;overflow:hidden;background:#2a1410;touch-action:none;}' +
    '.av-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab;}' +
    '.av-zoom{display:flex;align-items:center;gap:10px;font-weight:800;}' +
    '.av-zoom input{flex:1;accent-color:#e23b2e;height:36px;}' +
    '.av-row{display:flex;gap:10px;}.av-row .btn{flex:1 1 0;min-width:0;}.av-row .av-rot{flex:0 0 64px;font-size:26px;padding:0;}'
  );

  // ---------- image helpers ----------
  function readFileImage(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = '';
      img.onload = function () { if (url) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } } resolve(img); };
      img.onerror = function () { if (url) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } } reject(new Error('bad image')); };
      try {
        if (window.URL && URL.createObjectURL) { url = URL.createObjectURL(file); img.src = url; return; }
      } catch (e) { url = ''; }
      try {
        var fr = new FileReader();
        fr.onload = function () { img.src = fr.result; };
        fr.onerror = function () { reject(new Error('read failed')); };
        fr.readAsDataURL(file);
      } catch (e2) { reject(e2); }
    });
  }
  // Upright working copy, at most maxDim on its long side.
  function toWorkCanvas(src, maxDim, quarterTurns) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    if (!w || !h) throw new Error('empty image');
    var k = Math.min(1, maxDim / Math.max(w, h));
    var dw = Math.max(1, Math.round(w * k)), dh = Math.max(1, Math.round(h * k));
    var q = ((quarterTurns || 0) % 4 + 4) % 4;
    var c = document.createElement('canvas');
    c.width = q % 2 ? dh : dw; c.height = q % 2 ? dw : dh;
    var g = c.getContext('2d');
    g.save();
    g.translate(c.width / 2, c.height / 2);
    g.rotate(q * Math.PI / 2);
    g.drawImage(src, -dw / 2, -dh / 2, dw, dh);
    g.restore();
    return c;
  }
  var raf = window.requestAnimationFrame ? function (f) { return window.requestAnimationFrame(f); } : function (f) { return setTimeout(f, 16); };

  // ---------- the editor ----------
  /**
   * PD.avatar.openEditor(player, { onChange(meta {outfit, acc}), onClose() , track(el) })
   * Returns the overlay element.
   */
  function openEditor(player, o) {
    o = o || {};
    var m = metaFor(player);
    var id = m.id;
    var ov = document.createElement('div');
    ov.className = 'pd-ov av-ed';
    document.body.appendChild(ov);
    if (typeof o.track === 'function') o.track(ov);
    var msg = '';
    var closed = false;
    var lastFocus = null;
    try { lastFocus = document.activeElement; } catch (e) { /* ignore */ }

    function close() {
      if (closed) return;
      closed = true;
      try { if (ov.parentNode) ov.parentNode.removeChild(ov); } catch (e) { /* ignore */ }
      document.removeEventListener('keydown', onKey);
      try { if (typeof o.onClose === 'function') o.onClose(); } catch (e) { console.warn(e); }
      try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) { /* ignore */ }
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    ov.addEventListener('click', function (ev) { if (ev.target === ov) close(); });

    function changeMeta(k, v) {
      m[k] = v;
      try { if (typeof o.onChange === 'function') o.onChange({ outfit: m.outfit, acc: m.acc }); } catch (e) { console.warn(e); }
    }

    function mainView() {
      var has = !!get(id);
      ov.innerHTML =
        '<div class="av-ed-card" role="dialog" aria-modal="true" aria-label="Bobblehead for ' + esc(m.name) + '">' +
        '<div class="av-ed-top"><div class="title">' + esc(m.name) + '</div>' +
        '<button class="av-ed-x" type="button" data-avx="close" aria-label="Close">&times;</button></div>' +
        '<div class="av-small">Make your bobblehead · <span lang="zh-Hans">做个摇头小人</span></div>' +
        '<div class="av-ed-prev">' + avatarHTML(m, 124, { label: true }) + '</div>' +
        '<div class="av-file-row">' +
        '<label class="btn primary av-file">Take a selfie<input type="file" accept="image/*" capture="user" data-avfile="cam" aria-label="Take a selfie"></label>' +
        '<label class="btn ghost av-file">Choose a photo<input type="file" accept="image/*" data-avfile="lib" aria-label="Choose a photo"></label>' +
        '</div>' +
        '<div class="av-small">Your photo stays on this phone. Nothing is uploaded. · 照片只留在这部手机上。</div>' +
        (has ? '<button class="btn ghost wide" type="button" data-avx="rmphoto">Remove photo · 删除照片</button>' : '') +
        '<div class="av-sec">Outfit color · <span lang="zh-Hans">衣服颜色</span></div>' +
        '<div class="av-swatches">' + OUTFIT_KEYS.map(function (k) {
          return '<button class="av-sw" type="button" data-avout="' + k + '" aria-pressed="' + (m.outfit === k) + '" aria-label="' + OUTFITS[k].en + '" style="background:' + OUTFITS[k].c + '"></button>';
        }).join('') + '</div>' +
        '<div class="av-sec">New Year extra · <span lang="zh-Hans">新年小物</span></div>' +
        '<div class="av-accs">' + ACC_KEYS.map(function (k) {
          return '<button class="chip av-acc" type="button" data-avacc="' + k + '" aria-pressed="' + (m.acc === k) + '">' + ACCS[k].en + ' <span lang="zh-Hans">' + ACCS[k].zh + '</span></button>';
        }).join('') + '</div>' +
        '<div class="av-msg" role="status">' + esc(msg) + '</div>' +
        '<button class="btn gold wide" type="button" data-avx="close">Done · 好了</button>' +
        '</div>';
      msg = '';
      wireMain();
      try { var b = ov.querySelector('.av-ed-x'); if (b) b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }

    function wireMain() {
      var card = ov.querySelector('.av-ed-card');
      card.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target : null;
        if (!t) return;
        var b = t.closest('[data-avx],[data-avout],[data-avacc]');
        if (!b) return;
        if (b.hasAttribute('data-avout')) { PD.sfx && PD.sfx('tap'); changeMeta('outfit', b.getAttribute('data-avout')); mainView(); return; }
        if (b.hasAttribute('data-avacc')) { PD.sfx && PD.sfx('tap'); changeMeta('acc', b.getAttribute('data-avacc')); mainView(); return; }
        var a = b.getAttribute('data-avx');
        if (a === 'close') { PD.sfx && PD.sfx('tap'); close(); return; }
        if (a === 'rmphoto') { PD.sfx && PD.sfx('skip'); remove(id); msg = 'Photo removed.'; mainView(); return; }
      });
      var inputs = ov.querySelectorAll('[data-avfile]');
      for (var i = 0; i < inputs.length; i++) {
        inputs[i].addEventListener('change', function () {
          var f = this.files && this.files[0];
          this.value = '';
          if (!f) return;
          if (f.type && !/^image\//.test(f.type)) { msg = 'That file isn\'t a photo. Try another one.'; mainView(); return; }
          var el = ov.querySelector('.av-msg'); if (el) el.textContent = 'Opening photo…';
          readFileImage(f).then(function (img) {
            if (closed) return;
            cropView(img);
          }, function () {
            if (closed) return;
            msg = 'Couldn\'t open that photo. Try another one.';
            mainView();
          });
        });
      }
    }

    // ----- crop: drag + zoom the photo so the face fills the circle -----
    function cropView(img) {
      var turns = 0;
      var work;
      try { work = toWorkCanvas(img, 1400, 0); } catch (e) { msg = 'Couldn\'t open that photo. Try another one.'; mainView(); return; }
      ov.innerHTML =
        '<div class="av-ed-card" role="dialog" aria-modal="true" aria-label="Fit your face in the circle">' +
        '<div class="av-ed-top"><div class="title">Fit your face</div>' +
        '<button class="av-ed-x" type="button" data-avc="cancel" aria-label="Cancel">&times;</button></div>' +
        '<div class="av-small">Drag to move. Pinch or slide to zoom. · 拖动、缩放，把脸放进圆圈。</div>' +
        '<div class="av-stage"><canvas aria-label="Your photo with a round head frame"></canvas></div>' +
        '<div class="av-zoom"><span aria-hidden="true">−</span><input type="range" min="100" max="500" value="100" aria-label="Zoom"><span aria-hidden="true">+</span></div>' +
        '<div class="av-msg" role="status"></div>' +
        '<div class="av-row"><button class="btn ghost av-rot" type="button" data-avc="rotate" aria-label="Rotate photo">↻</button>' +
        '<button class="btn gold" type="button" data-avc="save">Save my head · 保存</button></div>' +
        '</div>';
      var stage = ov.querySelector('.av-stage');
      var canvas = stage.querySelector('canvas');
      var slider = ov.querySelector('input[type="range"]');
      var g = canvas.getContext && canvas.getContext('2d');
      if (!g) { msg = 'This browser can\'t crop photos.'; mainView(); return; }
      var dpr = Math.min(3, window.devicePixelRatio || 1);
      var S = 300;
      try { var r = stage.getBoundingClientRect(); if (r && r.width > 50) S = r.width; } catch (e) { /* ignore */ }
      canvas.width = Math.round(S * dpr); canvas.height = Math.round(S * dpr);
      var R = S * 0.4;              // radius of the head circle in stage px
      var zoom = 1, ox = 0, oy = 0; // ox/oy: image center offset from stage center
      var base = 1;
      function setBase() { base = (2 * R) / Math.min(work.width, work.height); }
      setBase();
      function clamp() {
        zoom = Math.max(1, Math.min(5, zoom));
        var sc = base * zoom;
        var mx = Math.max(0, (work.width * sc - 2 * R) / 2), my = Math.max(0, (work.height * sc - 2 * R) / 2);
        ox = Math.max(-mx, Math.min(mx, ox));
        oy = Math.max(-my, Math.min(my, oy));
      }
      var queued = false;
      function draw() {
        queued = false;
        if (closed) return;
        var sc = base * zoom;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#2a1410';
        g.fillRect(0, 0, S, S);
        var w = work.width * sc, h = work.height * sc;
        g.drawImage(work, S / 2 + ox - w / 2, S / 2 + oy - h / 2, w, h);
        // dim everything outside the head circle
        g.beginPath();
        g.rect(0, 0, S, S);
        g.arc(S / 2, S / 2, R, 0, Math.PI * 2, true);
        g.fillStyle = 'rgba(42,20,16,.6)';
        try { g.fill('evenodd'); } catch (e) { g.fill(); }
        g.beginPath();
        g.arc(S / 2, S / 2, R, 0, Math.PI * 2);
        g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
        // a faint chin guide so people know to center their face
        g.beginPath();
        g.arc(S / 2, S / 2, R - 9, Math.PI * 0.2, Math.PI * 0.8);
        g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.45)'; g.stroke();
      }
      function redraw() { if (!queued) { queued = true; raf(draw); } }
      clamp(); draw();

      // pointers: one finger drags, two fingers pinch
      var pts = {};
      var pinch = null;
      function count() { return Object.keys(pts).length; }
      function pair() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }
      function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) || 1; }
      function startPinch() {
        var p = pair();
        pinch = { d: dist(p[0], p[1]), z: zoom, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, ox: ox, oy: oy };
      }
      canvas.addEventListener('pointerdown', function (ev) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
        if (count() === 2) startPinch();
        if (ev.preventDefault) ev.preventDefault();
      });
      canvas.addEventListener('pointermove', function (ev) {
        var p = pts[ev.pointerId];
        if (!p) return;
        var px = p.x, py = p.y;
        p.x = ev.clientX; p.y = ev.clientY;
        if (count() >= 2 && pinch) {
          var q = pair();
          var oldSc = base * zoom;
          zoom = pinch.z * dist(q[0], q[1]) / pinch.d;
          zoom = Math.max(1, Math.min(5, zoom));
          var k = (base * zoom) / oldSc;
          ox *= k; oy *= k;
          var mx = (q[0].x + q[1].x) / 2, my = (q[0].y + q[1].y) / 2;
          ox += mx - pinch.mx; oy += my - pinch.my;
          pinch.mx = mx; pinch.my = my;
          slider.value = String(Math.round(zoom * 100));
        } else if (count() === 1) {
          ox += p.x - px; oy += p.y - py;
        }
        clamp(); redraw();
      });
      function up(ev) {
        delete pts[ev.pointerId];
        if (count() === 2) startPinch(); else pinch = null;
      }
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('wheel', function (ev) {
        if (ev.preventDefault) ev.preventDefault();
        var oldSc = base * zoom;
        zoom *= ev.deltaY < 0 ? 1.08 : 1 / 1.08;
        zoom = Math.max(1, Math.min(5, zoom));
        var k = (base * zoom) / oldSc; ox *= k; oy *= k;
        slider.value = String(Math.round(zoom * 100));
        clamp(); redraw();
      }, { passive: false });
      slider.addEventListener('input', function () {
        var oldSc = base * zoom;
        zoom = (+slider.value || 100) / 100;
        var k = (base * zoom) / oldSc; ox *= k; oy *= k;
        clamp(); redraw();
      });

      ov.querySelector('.av-ed-card').addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-avc]') : null;
        if (!b) return;
        var a = b.getAttribute('data-avc');
        if (a === 'cancel') { PD.sfx && PD.sfx('tap'); mainView(); return; }
        if (a === 'rotate') {
          PD.sfx && PD.sfx('tap');
          turns = (turns + 1) % 4;
          try { work = toWorkCanvas(img, 1400, turns); } catch (e) { return; }
          setBase(); zoom = 1; ox = 0; oy = 0; slider.value = '100'; clamp(); redraw();
          return;
        }
        if (a === 'save') {
          b.disabled = true;
          var out;
          try { out = exportHead(); } catch (e) { out = ''; }
          if (!out) { b.disabled = false; var me = ov.querySelector('.av-msg'); if (me) me.textContent = 'Couldn\'t save that photo. Try another one.'; return; }
          PD.sfx && PD.sfx('good');
          set(id, out).then(function (kept) {
            if (closed) return;
            msg = kept ? 'Looking good!' : 'Saved for this session only — this browser won\'t keep photos after you close it.';
            mainView();
          });
        }
      });

      function exportHead() {
        var c = document.createElement('canvas');
        c.width = HEAD_PX; c.height = HEAD_PX;
        var x = c.getContext('2d');
        var k = HEAD_PX / (2 * R);
        var sc = base * zoom;
        var w = work.width * sc, h = work.height * sc;
        var left = S / 2 + ox - w / 2 - (S / 2 - R), top = S / 2 + oy - h / 2 - (S / 2 - R);
        x.fillStyle = pastel(OUTFITS[m.outfit].c);
        x.fillRect(0, 0, HEAD_PX, HEAD_PX);
        x.save();
        x.beginPath();
        x.arc(HEAD_PX / 2, HEAD_PX / 2, HEAD_PX / 2, 0, Math.PI * 2);
        x.clip();
        x.imageSmoothingQuality = 'high';
        x.drawImage(work, left * k, top * k, w * k, h * k);
        x.restore();
        var q = 0.86, url = '';
        for (var i = 0; i < 6; i++) {
          url = c.toDataURL('image/jpeg', q);
          if (url.length <= MAX_DATAURL) break;
          q -= 0.1;
        }
        if (!validSrc(url) || url.length > MAX_DATAURL * 1.6) return '';
        return url;
      }
    }

    mainView();
    return ov;
  }

  var api = {
    OUTFITS: OUTFITS,
    OUTFIT_KEYS: OUTFIT_KEYS,
    ACCS: ACCS,
    ACC_KEYS: ACC_KEYS,
    lookup: null,          // app sets: function(id) -> stored player {id, name, outfit, acc}
    load: load,
    get: get,
    set: set,
    remove: remove,
    setTemp: setTemp,
    validSrc: validSrc,
    MAX_DATAURL: MAX_DATAURL,
    persistent: persistent,
    mode: function () { return mode; },
    why: function () { return whyMemory; },
    cleanMeta: cleanMeta,
    initialOf: initialOf,
    openEditor: openEditor,
    refresh: refreshDom
  };
  PD.avatar = api;
  PD.avatarHTML = avatarHTML;
})();
