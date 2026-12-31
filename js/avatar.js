/* Pass the Dumpling 传饺子 — selfie figurine avatars (Jade Garden watercolor).
   ONE SOURCE, TWO COPIES: family-game/avatar.js (one-phone) and family-game-room/js/avatar.js (game room) are
   the same file except the FLAVOR line below. Edit one, copy it to the other, change FLAVOR.

   What it does
   - A selfie becomes a cut-out head (hair + face, transparent PNG ~256 px), made ON THE DEVICE. The cutter is
     Google MediaPipe Tasks Vision (face detector + selfie segmenter), loaded at runtime from cdn.jsdelivr.net
     (script + wasm) and storage.googleapis.com (models) only when someone picks a photo. If it can't load
     (offline, old phone, blocked), the photo falls back to a manual round crop with a soft feathered edge.
     Either way the person can drag / zoom / rotate afterwards.
   - The head sits, slightly oversized like a bobblehead, on a HAND-PAINTED watercolor figurine:
     art/body-<style>-<outfit>.png (style = feminine | masculine | neutral; 13 bodies, see BODIES below).
     Players pick a body style (Feminine 女 / Masculine 男 / Neutral 中性) and an outfit (qipao, hanfu, hanbok,
     changshan, Tang jacket, festive red jacket, jade knit, jade jacket). Neutral may wear any outfit.
     Player data: { outfit: <old colour key, kept in sync>, acc, style, fig: '<style>-<outfit>' }. Older data
     without fig maps its colour to a default figurine (COLOR_FIG). If a body PNG is missing, the old SVG
     watercolor body (feTurbulence + feDisplacementMap) is drawn instead.
   - No selfie: a soft watercolor dumpling face with the player's initial.
   - Photos live in IndexedDB on the device (never localStorage). Room only: setTemp() keeps other players'
     heads in memory for the night; the phone's existing 'photo' message is the only way a head leaves a phone.

   ART SPEC: body PNGs are transparent, aspect 150 : 199 (previews 150 x 199; full-resolution files may replace
   them with the SAME names and aspect). Each has a pale empty head circle; its centre and radius are in BODIES
   (h: [cx, cy, r], cx and r as a fraction of the width, cy of the height), measured on the art and checked by
   compositing a test face. The app hides that circle with a CSS mask and places the head over it. Hands
   (for the lantern and mandarin) are in BODIES too (hand: [lx, ly, rx, ry]). Accessories and the crown are
   SVG overlays in the same 150 x 199 frame.

   Plain browser JS, no build step. Loads after core.js. */
(function () {
  'use strict';

  var PD = window.PD;
  if (!PD) return;
  // One language at a time (EN or 中文): PD.L from core.js picks the side; English if core.js isn't loaded.
  function tr(en, zh) { return PD.L ? PD.L(en, zh) : en; }
  function zhAttr() { return PD.lang === 'zh' ? ' lang="zh-Hans"' : ''; }
  var FLAVOR = 'room'; // 'room' | 'onephone' : the only line that differs between the two copies
  var DB_NAME = FLAVOR === 'room' ? 'ptd-room-avatars' : 'pd-avatars';
  var esc = PD.esc || function (s) { return String(s == null ? '' : s); };
  var HAS_DOM = typeof document !== 'undefined' && !!document.createElement;

  // Jade Garden palette
  var INK = '#1D2F2A', JADE = '#2A7E66', BLUSH = '#FFE1E9', MINT = '#D3EFE2', IVORY = '#FFFBF2';
  var SKIN = '#F5D2C0';
  var OUTFITS = {
    red:      { c: '#D9574B', sh: '#A63A31', hi: '#F3A396', en: 'Red',      zh: '红' },
    gold:     { c: '#E5B04A', sh: '#AF7E27', hi: '#F7DA98', en: 'Gold',     zh: '金' },
    jade:     { c: '#2A7E66', sh: '#1B5646', hi: '#86C8AE', en: 'Jade',     zh: '玉' },
    pink:     { c: '#EE9BB0', sh: '#C26C85', hi: '#FFD3DE', en: 'Pink',     zh: '粉' },
    sky:      { c: '#7DB4DA', sh: '#4C82AB', hi: '#C3E2F5', en: 'Sky',      zh: '蓝' },
    lavender: { c: '#AD9ADB', sh: '#7C69B2', hi: '#DDD3F4', en: 'Lavender', zh: '紫' }
  };
  var OUTFIT_KEYS = ['red', 'gold', 'jade', 'pink', 'sky', 'lavender'];
  var ACCS = {
    none:    { en: 'None',      zh: '无' },
    scarf:   { en: 'Red scarf', zh: '红围巾' },
    lantern: { en: 'Lantern',   zh: '灯笼' },
    orange:  { en: 'Mandarin',  zh: '橘子' }
  };
  var ACC_KEYS = ['none', 'scarf', 'lantern', 'orange'];

  // ---------- painted figurines: body style + outfit ----------
  var STYLES = {
    feminine:  { en: 'Feminine',  zh: '女',   py: 'nǚ' },
    masculine: { en: 'Masculine', zh: '男',   py: 'nán' },
    neutral:   { en: 'Neutral',   zh: '中性', py: 'zhōngxìng' }
  };
  var STYLE_KEYS = ['feminine', 'masculine', 'neutral'];
  var FIG_OUTFITS = {
    qipao:            { en: 'Qipao',              zh: '旗袍',     py: 'qípáo' },
    'qipao-lavender': { en: 'Lavender qipao',     zh: '紫旗袍',   py: 'zǐ qípáo' },
    hanfu:            { en: 'Hanfu',              zh: '汉服',     py: 'hànfú' },
    hanbok:           { en: 'Hanbok',             zh: '韩服',     py: 'hánfú', ko: '한복' },
    redjacket:        { en: 'Festive red jacket', zh: '红棉袄',   py: 'hóng mián’ǎo' },
    jadeknit:         { en: 'Jade knit',          zh: '毛衣',     py: 'máoyī' },
    changshan:        { en: 'Changshan',          zh: '长衫',     py: 'chángshān' },
    tangjacket:       { en: 'Tang jacket',        zh: '唐装',     py: 'tángzhuāng' },
    jadejacket:       { en: 'Jade jacket',        zh: '玉色棉袄', py: 'yùsè mián’ǎo' }
  };
  // s: style, o: outfit, c: matching old colour key (kept in player.outfit),
  // h: head circle [cx, cy, r] (cx, r: fraction of width; cy: fraction of height), hand: [lx, ly, rx, ry].
  // Head circles measured on the art (alpha threshold + grid check) and verified by compositing a test face.
  var BODIES = {
    'feminine-qipao':          { s: 'feminine',  o: 'qipao',          c: 'jade',     h: [0.497, 0.219, 0.143], hand: [0.267, 0.543, 0.727, 0.543] },
    'feminine-qipao-lavender': { s: 'feminine',  o: 'qipao-lavender', c: 'lavender', h: [0.493, 0.251, 0.167], hand: [0.280, 0.523, 0.713, 0.523] },
    'feminine-hanfu':          { s: 'feminine',  o: 'hanfu',          c: 'pink',     h: [0.497, 0.214, 0.117], hand: [0.193, 0.467, 0.800, 0.462] },
    'feminine-hanbok':         { s: 'feminine',  o: 'hanbok',         c: 'pink',     h: [0.500, 0.249, 0.113], hand: [0.227, 0.447, 0.767, 0.447] },
    'feminine-redjacket':      { s: 'feminine',  o: 'redjacket',      c: 'red',      h: [0.497, 0.224, 0.163], hand: [0.160, 0.497, 0.833, 0.497] },
    'feminine-jadeknit':       { s: 'feminine',  o: 'jadeknit',       c: 'jade',     h: [0.497, 0.254, 0.150], hand: [0.200, 0.533, 0.793, 0.533] },
    'masculine-changshan':     { s: 'masculine', o: 'changshan',      c: 'sky',      h: [0.497, 0.198, 0.130], hand: [0.173, 0.503, 0.820, 0.503] },
    'masculine-tangjacket':    { s: 'masculine', o: 'tangjacket',     c: 'jade',     h: [0.493, 0.266, 0.173], hand: [0.167, 0.513, 0.820, 0.508] },
    'masculine-hanfu':         { s: 'masculine', o: 'hanfu',          c: 'jade',     h: [0.500, 0.231, 0.127], hand: [0.180, 0.487, 0.813, 0.487] },
    'masculine-hanbok':        { s: 'masculine', o: 'hanbok',         c: 'sky',      h: [0.497, 0.234, 0.170], hand: [0.173, 0.528, 0.820, 0.528] },
    'masculine-redjacket':     { s: 'masculine', o: 'redjacket',      c: 'red',      h: [0.497, 0.234, 0.170], hand: [0.140, 0.513, 0.853, 0.513] },
    'masculine-jadeknit':      { s: 'masculine', o: 'jadeknit',       c: 'jade',     h: [0.500, 0.236, 0.133], hand: [0.180, 0.497, 0.813, 0.503] },
    'neutral-jadejacket':      { s: 'neutral',   o: 'jadejacket',     c: 'jade',     h: [0.497, 0.204, 0.163], hand: [0.120, 0.497, 0.873, 0.497] }
  };
  var BODY_KEYS = Object.keys(BODIES);
  var FIGS_BY_STYLE = {
    feminine:  ['feminine-qipao', 'feminine-qipao-lavender', 'feminine-hanfu', 'feminine-hanbok', 'feminine-redjacket', 'feminine-jadeknit'],
    masculine: ['masculine-changshan', 'masculine-tangjacket', 'masculine-hanfu', 'masculine-hanbok', 'masculine-redjacket', 'masculine-jadeknit']
  };
  // Neutral: the jade jacket first, then any outfit.
  FIGS_BY_STYLE.neutral = ['neutral-jadejacket'].concat(FIGS_BY_STYLE.feminine, FIGS_BY_STYLE.masculine);
  // Older saved players only have a colour: give each colour a figurine that suits anyone.
  var COLOR_FIG = {
    red: 'masculine-redjacket', gold: 'masculine-tangjacket', jade: 'neutral-jadejacket',
    pink: 'feminine-redjacket', sky: 'masculine-jadeknit', lavender: 'masculine-changshan'
  };
  var BOX_H = 13.27;                       // figurine box: 10em wide x 13.27em tall (art aspect 150 : 199)
  var FALLBACK_SLOT = [0.5, 0.429, 0.194]; // head slot when the SVG body stands in for a missing PNG
  var FALLBACK_HAND = [0.215, 0.546, 0.785, 0.546];
  // head square side (x head-circle radius) and where the face centre sits in that square, per kind of head
  var HEAD_K = { cutout: [3.6, 0.56], dump: [3.0, 0.545], round: [2.5, 0.5] };
  var CROWN_TOP = { cutout: -0.16, dump: -0.06, round: -0.26 }; // crown top, as a fraction of the head square
  function validFig(f) { return typeof f === 'string' && Object.prototype.hasOwnProperty.call(BODIES, f); }
  function validStyle(s) { return typeof s === 'string' && Object.prototype.hasOwnProperty.call(STYLES, s); }
  function figLabel(f) { var b = BODIES[f]; return b ? FIG_OUTFITS[b.o] : null; }
  var SIZES = { s: 40, m: 72, l: 160, xl: 240 };
  var HEAD_PX = 256;
  var MAX_DATAURL = 60 * 1024;                       // characters (the room engine accepts up to 1.4x this)
  var SEND_LIMIT = Math.floor(MAX_DATAURL * 1.4) - 512; // what a new head may weigh so the room can send it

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
  // 'cutout' = transparent PNG/WebP head (new), 'round' = older round JPEG crop, 'dump' = no photo
  function headKind(src) { return !src ? 'dump' : (/^data:image\/jpeg/i.test(src) ? 'round' : 'cutout'); }

  function cleanMeta(from, to) {
    to = to || {};
    if (from && OUTFITS[from.outfit]) to.outfit = from.outfit;
    if (from && ACCS[from.acc] && from.acc !== 'none') to.acc = from.acc;
    if (from && validFig(from.fig)) to.fig = from.fig;
    if (from && validStyle(from.style)) to.style = from.style;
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
        var req = idb.open(DB_NAME, 1);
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

  // ---------- hand-painted body art ----------
  var ART_BASE = 'art/';
  var art = { body: {}, missing: {} };   // body: fig -> URL override; missing: fig -> true (PNG failed, SVG body instead)
  var probed = {};
  var artInit = false;
  function artCount() { return Object.keys(art.body).length; }
  function bodyUrl(fig) { return art.body[fig] || (ART_BASE + 'body-' + fig + '.png'); }
  function hasArt(fig) { return validFig(fig) && !art.missing[fig]; }
  // Tests / pages can set the map: { body: { 'feminine-qipao': 'url', 'masculine-hanfu': false (= missing, SVG body) } }.
  function setArt(map) {
    artInit = true;
    art = { body: {}, missing: {} };
    map = map || {};
    BODY_KEYS.forEach(function (k) {
      var v = map.body && map.body[k];
      if (typeof v === 'string' && v) art.body[k] = v;
      else if (v === false) art.missing[k] = true;
    });
    refreshAll();
  }
  function initArt() {
    if (artInit) return;
    artInit = true;
    try {
      if (window.PD_AVATAR_ART === false) { BODY_KEYS.forEach(function (k) { art.missing[k] = true; }); return; }
      if (window.PD_AVATAR_ART && typeof window.PD_AVATAR_ART === 'object') setArt(window.PD_AVATAR_ART);
    } catch (e) { /* ignore */ }
  }
  // Check each body PNG once, the first time it is drawn. A file that won't load falls back to the SVG body.
  function probeArt(fig) {
    if (!validFig(fig) || probed[fig] || art.missing[fig]) return;
    probed[fig] = true;
    if (!HAS_DOM || typeof Image !== 'function') return;
    try {
      var im = new Image();
      im.onerror = function () { art.missing[fig] = true; refreshAll(); };
      im.src = bodyUrl(fig);
    } catch (e) { /* ignore */ }
  }

  // ---------- watercolor filters (one hidden <svg> per page, shared by every avatar) ----------
  var DEFS =
    '<svg id="avwc-defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden;left:-9px;top:-9px">' +
    '<defs>' +
    // wash: wobbly edge, a little bleed, darker pigment pooled at the rim, and paper grain through the wash
    '<filter id="avwc-wash" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="warp" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="shape"/>' +
      '<feGaussianBlur in="shape" stdDeviation="0.45" result="soft"/>' +
      '<feMorphology in="soft" operator="erode" radius="1.1" result="inner"/>' +
      '<feComposite in="soft" in2="inner" operator="out" result="rim"/>' +
      '<feGaussianBlur in="rim" stdDeviation="0.55" result="rimSoft"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" result="grain"/>' +
      '<feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.27" result="grainA"/>' +
      '<feComposite in="soft" in2="grainA" operator="in" result="grainy"/>' +
      '<feMerge><feMergeNode in="grainy"/><feMergeNode in="rimSoft"/></feMerge>' +
    '</filter>' +
    // soft: for small painted details (collar, buttons, eyes): wobble + bleed only
    '<filter id="avwc-soft" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="11" result="warp"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="warp" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="shape"/>' +
      '<feGaussianBlur in="shape" stdDeviation="0.3"/>' +
    '</filter>' +
    '</defs></svg>';
  var defsDone = false;
  function ensureDefs() {
    if (defsDone || !HAS_DOM) return;
    try {
      if (document.getElementById('avwc-defs')) { defsDone = true; return; }
      if (!document.body) return;
      var d = document.createElement('div');
      d.innerHTML = DEFS;
      document.body.appendChild(d.firstChild);
      defsDone = true;
    } catch (e) { /* the shapes still show, just without the paint effect */ }
  }
  if (HAS_DOM) {
    try {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ensureDefs(); initArt(); });
      else setTimeout(function () { ensureDefs(); initArt(); }, 0);
    } catch (e) { /* ignore */ }
  }

  // ---------- drawing: body, accessories, crown, dumpling face ----------
  var W = ' filter="url(#avwc-wash)"', SOFT = ' filter="url(#avwc-soft)"';
  function bodySvg(outfit) {
    var o = OUTFITS[outfit] || OUTFITS.red;
    var knot = outfit === 'gold' ? JADE : '#D49A33';
    return '<svg class="av-body" viewBox="0 0 100 115" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' +
      // the figurine's little ground: a mint puddle with a jade bloom
      '<g' + W + '><ellipse cx="50" cy="108.6" rx="31" ry="5.4" fill="' + MINT + '"/>' +
      '<ellipse cx="50" cy="109.6" rx="21" ry="2.8" fill="' + JADE + '" opacity=".22"/></g>' +
      // feet (soft ink-jade, not black)
      '<g' + W + ' opacity=".88"><ellipse cx="40" cy="104" rx="7.6" ry="4.3" fill="#3B524B"/><ellipse cx="60" cy="104" rx="7.6" ry="4.3" fill="#3B524B"/></g>' +
      // sleeves behind the robe
      '<g' + W + '><path d="M31 66 Q17 74 18 88 Q21 93 26.5 89.5 Q27.5 79 36 73 Z" fill="' + o.c + '"/>' +
      '<path d="M69 66 Q83 74 82 88 Q79 93 73.5 89.5 Q72.5 79 64 73 Z" fill="' + o.c + '"/>' +
      '<path d="M19.5 83 Q19 90 24.5 90.5 Q26.5 87 26.5 82 Z" fill="' + o.sh + '" opacity=".5"/>' +
      '<path d="M80.5 83 Q81 90 75.5 90.5 Q73.5 87 73.5 82 Z" fill="' + o.sh + '" opacity=".5"/></g>' +
      // hands
      '<g' + W + '><circle cx="21.5" cy="91" r="3.9" fill="' + SKIN + '"/><circle cx="78.5" cy="91" r="3.9" fill="' + SKIN + '"/></g>' +
      // robe: main wash, a shadow wash, a highlight bloom and a hem band
      '<g' + W + '>' +
        '<path d="M35 61 Q50 56.5 65 61 Q78 77 75.5 95 Q73.5 105 50 105 Q26.5 105 24.5 95 Q22 77 35 61 Z" fill="' + o.c + '" opacity=".93"/>' +
        '<path d="M27 86 Q27 101 44 103.5 Q34 96 33 84 Q31.5 74 35.5 66 Q27 74 27 86 Z" fill="' + o.sh + '" opacity=".42"/>' +
        '<path d="M59 63.5 Q70 69 71.5 82 Q66 74 57.5 68.5 Z" fill="' + o.hi + '" opacity=".75"/>' +
        '<path d="M25.5 96.5 Q50 103 74.5 96.5 L74.8 99.6 Q50 107.4 25.2 99.6 Z" fill="' + o.sh + '" opacity=".45"/>' +
      '</g>' +
      // mandarin collar, placket and frog-knot buttons, painted in the outfit's own darker tone
      '<g' + SOFT + '>' +
        '<path d="M38 61.4 Q50 66 62 61.4 L61 65.6 Q50 70.2 39 65.6 Z" fill="' + o.sh + '" opacity=".72"/>' +
        '<path d="M50 68 V102" stroke="' + o.sh + '" stroke-width="1.3" opacity=".5" fill="none" stroke-linecap="round"/>' +
        '<path d="M46.4 76 h7.2 M46.4 85 h7.2 M46.4 94 h7.2" stroke="' + knot + '" stroke-width="1.7" stroke-linecap="round" opacity=".92"/>' +
        '<circle cx="50" cy="76" r="1.5" fill="' + knot + '"/><circle cx="50" cy="85" r="1.5" fill="' + knot + '"/><circle cx="50" cy="94" r="1.5" fill="' + knot + '"/>' +
      '</g>' +
      '</svg>';
  }
  // Accessories in the painted bodies' 150 x 199 frame: scarf under the chin, lantern in the right hand,
  // mandarin in the left hand (anchors from BODIES; the SVG stand-in body has its own).
  function accSvg(acc, fig) {
    var hs = hasArt(fig) ? BODIES[fig].h : FALLBACK_SLOT, hd = hasArt(fig) ? BODIES[fig].hand : FALLBACK_HAND;
    var R = hs[2] * 150, nx = hs[0] * 150, ny = hs[1] * 199 + R * 1.25;
    function n(v) { return String(Math.round(v * 10) / 10); }
    function pt(dx, dy) { return n(nx + dx * R) + ' ' + n(ny + dy * R); }
    var s = '';
    if (acc === 'scarf') {
      s = '<g' + W + '><path d="M' + pt(-1.3, -0.35) + ' Q' + pt(0, 0.55) + ' ' + pt(1.3, -0.35) + ' L' + pt(1.36, 0.16) + ' Q' + pt(0, 1.1) + ' ' + pt(-1.36, 0.16) + ' Z" fill="#D64A3F" opacity=".93"/>' +
        '<path d="M' + pt(0.3, 0.5) + ' Q' + pt(0.62, 1.2) + ' ' + pt(0.82, 1.95) + ' L' + pt(0.3, 1.88) + ' Q' + pt(0.22, 1.15) + ' ' + pt(0.02, 0.62) + ' Z" fill="#BF3C32" opacity=".9"/></g>' +
        '<g' + SOFT + '><path d="M' + pt(0.36, 1.9) + ' l-.8 4 M' + pt(0.56, 1.93) + ' l0 4 M' + pt(0.76, 1.95) + ' l.8 4" stroke="#E5B04A" stroke-width="1.6" stroke-linecap="round"/></g>';
    } else if (acc === 'lantern') {
      var x = hd[2] * 150 + 3, y = hd[3] * 199;
      s = '<g' + SOFT + '><path d="M' + n(x - 3) + ' ' + n(y) + ' Q' + n(x + 2) + ' ' + n(y + 1) + ' ' + n(x + 2) + ' ' + n(y + 6) + '" stroke="#6E5530" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>' +
        '<g' + W + '><rect x="' + n(x - 5) + '" y="' + n(y + 6) + '" width="14" height="4" rx="1.6" fill="#E5B04A"/>' +
        '<ellipse cx="' + n(x + 2) + '" cy="' + n(y + 19) + '" rx="11.5" ry="11" fill="#D64A3F" opacity=".95"/>' +
        '<ellipse cx="' + n(x - 1.5) + '" cy="' + n(y + 15) + '" rx="3.4" ry="4.6" fill="#F6A38F" opacity=".7"/>' +
        '<rect x="' + n(x - 5) + '" y="' + n(y + 28) + '" width="14" height="4" rx="1.6" fill="#E5B04A"/></g>' +
        '<g' + SOFT + '><path d="M' + n(x + 2) + ' ' + n(y + 10) + ' V' + n(y + 28) + ' M' + n(x - 4) + ' ' + n(y + 12) + ' Q' + n(x - 7) + ' ' + n(y + 19) + ' ' + n(x - 4) + ' ' + n(y + 26) +
        ' M' + n(x + 8) + ' ' + n(y + 12) + ' Q' + n(x + 11) + ' ' + n(y + 19) + ' ' + n(x + 8) + ' ' + n(y + 26) + '" stroke="#F4C870" stroke-width="1.2" fill="none" opacity=".9"/>' +
        '<path d="M' + n(x + 2) + ' ' + n(y + 32) + ' V' + n(y + 40) + '" stroke="#E5B04A" stroke-width="2.2" stroke-linecap="round"/></g>';
    } else if (acc === 'orange') {
      var ox = hd[0] * 150 - 1, oy = hd[1] * 199 + 3;
      s = '<g' + W + '><circle cx="' + n(ox) + '" cy="' + n(oy) + '" r="9" fill="#F08A2B" opacity=".95"/>' +
        '<ellipse cx="' + n(ox - 3) + '" cy="' + n(oy - 3.2) + '" rx="2.8" ry="2.1" fill="#FFD29B" opacity=".85"/>' +
        '<path d="M' + n(ox) + ' ' + n(oy - 8.6) + ' q5 -6.6 10.4 -3.2 q-4.8 5.6 -10.4 3.2 z" fill="' + JADE + '" opacity=".9"/></g>';
    }
    return s ? '<svg class="av-acc-svg" viewBox="0 0 150 199" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + s + '</svg>' : '';
  }
  function crownSvg() {
    return '<svg class="av-crown" viewBox="0 0 60 36" aria-hidden="true" focusable="false">' +
      '<g' + W + '><path d="M6 32 L4 10 L18 20 L30 4 L42 20 L56 10 L54 32 Z" fill="#E5B04A"/>' +
      '<path d="M8 27 L52 27 L53.5 32 L6.5 32 Z" fill="#AF7E27" opacity=".45"/></g>' +
      '<g' + SOFT + '><circle cx="30" cy="22" r="4" fill="#D64A3F"/>' +
      '<circle cx="4" cy="9" r="3.4" fill="' + IVORY + '"/><circle cx="30" cy="4" r="3.4" fill="' + IVORY + '"/><circle cx="56" cy="9" r="3.4" fill="' + IVORY + '"/></g></svg>';
  }
  function dumplingSvg() {
    return '<svg class="av-dumpsvg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      '<g' + W + '>' +
        '<path d="M8 64 Q7 38 30 27 Q50 18 70 27 Q93 38 92 64 Q90 90 50 91 Q10 90 8 64 Z" fill="#FFF3DD"/>' +
        '<path d="M12 70 Q20 88 50 89.5 Q30 82 21 66 Z" fill="#E8D3AE" opacity=".75"/>' +
        '<path d="M30 27.5 Q50 18 70 27.5 Q60 31 50 30 Q40 31 30 27.5 Z" fill="#EFDDBC" opacity=".85"/>' +
      '</g>' +
      '<g' + SOFT + ' fill="none" stroke="#CDB386" stroke-width="2.2" stroke-linecap="round" opacity=".9">' +
        '<path d="M32 31 Q35.5 23.5 41 27"/><path d="M43 26.5 Q46 19.5 51.5 23.5"/><path d="M53 23.5 Q57.5 19.5 60 26.5"/><path d="M62 27 Q66.5 25 68.5 31"/>' +
      '</g>' +
      '<g' + SOFT + '><ellipse cx="23" cy="66" rx="8.5" ry="5.2" fill="#F4A3B4" opacity=".55"/><ellipse cx="77" cy="66" rx="8.5" ry="5.2" fill="#F4A3B4" opacity=".55"/>' +
        '<path d="M32 46 Q36.5 40.5 41 46" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".78"/>' +
        '<path d="M59 46 Q63.5 40.5 68 46" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".78"/></g>' +
      '</svg>';
  }

  // Small avatars (48 px and under) skip the filters: the wobble is under a pixel there, and lists of chips stay fast.
  function plainIf(svg, plain) { return plain ? svg.replace(/ filter="url\(#avwc-[a-z]+\)"/g, '') : svg; }
  function headInner(m, src, plain) {
    if (src) return '<img class="av-photo" alt="" src="' + esc(src) + '" draggable="false">';
    // the initial is drawn with CSS (attr) so it stays out of the page text
    return plainIf(dumplingSvg(), plain) + '<span class="av-init" data-init="' + esc(initialOf(m.name)) + '"></span>';
  }
  // The painted body hides its pale head circle under a soft CSS mask, so any head shape sits cleanly on it.
  function maskFor(fig) {
    var h = BODIES[fig].h, r = h[2] * 10;
    var g = 'radial-gradient(circle at ' + (h[0] * 100).toFixed(1) + '% ' + (h[1] * 100).toFixed(1) + '%,transparent ' + r.toFixed(2) + 'em,#000 ' + (r * 1.08).toFixed(2) + 'em)';
    return '-webkit-mask-image:' + g + ';mask-image:' + g;
  }
  function bodyLayer(fig, colour, plain) {
    if (!hasArt(fig)) return plainIf(bodySvg(colour), plain);
    probeArt(fig);
    return '<img class="av-art av-art-body" alt="" src="' + esc(bodyUrl(fig)) + '" style="' + maskFor(fig) + '" draggable="false">';
  }
  function accLayer(acc, fig, plain) {
    if (!acc || acc === 'none') return '';
    return plainIf(accSvg(acc, fig), plain);
  }
  // Where the head goes (em, in the 10em-wide box): over the body's head circle, a little bigger (bobblehead).
  function headGeom(fig, kind) {
    var h = hasArt(fig) ? BODIES[fig].h : FALLBACK_SLOT, k = HEAD_K[kind] || HEAD_K.dump;
    var side = k[0] * h[2] * 10;
    return { l: h[0] * 10 - side / 2, t: h[1] * BOX_H - k[1] * side, s: side };
  }
  var MINI_GEOM = { l: 0, t: 0, s: 10 };
  function headStyle(g) { return 'left:' + g.l.toFixed(2) + 'em;top:' + g.t.toFixed(2) + 'em;width:' + g.s.toFixed(2) + 'em;height:' + g.s.toFixed(2) + 'em'; }
  function crownLift(g, kind) { return Math.max(0, -(g.t + (CROWN_TOP[kind] || CROWN_TOP.cutout) * g.s) + 0.2); }

  function has(o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }
  var known = {}; // id -> { fig, style }: last figurine seen for a player (fills calls that pass only id / name / colour)
  function metaFor(player, noRemember) {
    player = player || {};
    var full = null;
    try { if (typeof api.lookup === 'function' && player.id != null) full = api.lookup(player.id); } catch (e) { full = null; }
    full = full || {};
    var id = player.id || full.id || '';
    function pick(k, ok) { return ok(player[k]) ? player[k] : (ok(full[k]) ? full[k] : ''); }
    var colour = pick('outfit', function (v) { return has(OUTFITS, v); });
    var acc = pick('acc', function (v) { return has(ACCS, v); }) || 'none';
    var fig = pick('fig', validFig), style = pick('style', validStyle);
    if (fig && id && !noRemember) known[id] = { fig: fig, style: style || BODIES[fig].s };
    if (!fig && id && known[id]) { fig = known[id].fig; style = style || known[id].style; }
    if (!colour) colour = fig ? BODIES[fig].c : defaultOutfit(id || player.name || full.name);
    if (!style) style = fig ? BODIES[fig].s : 'neutral';   // older data: neutral (may wear any outfit)
    if (!fig) fig = COLOR_FIG[colour] || 'neutral-jadejacket';
    return { id: id, name: player.name || full.name || '', outfit: colour, acc: acc, style: style, fig: fig };
  }

  /**
   * PD.avatarHTML(player, size, opts)
   * size: 's' (40px) | 'm' (72px) | 'l' (160px) | 'xl' (240px) | a number of px (width).
   * opts: { crown, bob (default on for m/l/xl), label (role=img with the name), mini (head only; automatic
   *         under 32 px), src (show this head instead of the saved one, e.g. a live preview), cls }
   */
  function avatarHTML(player, size, opts) {
    opts = opts || {};
    if (HAS_DOM) { ensureDefs(); initArt(); }
    var m = metaFor(player, opts.thumb);
    var px = typeof size === 'number' ? size : (SIZES[size] || SIZES.m);
    px = Math.max(16, Math.min(320, Math.round(px)));
    var mini = opts.mini != null ? !!opts.mini : px < 32;
    var plain = px <= 48;
    var sizeCls = typeof size === 'string' && SIZES[size] ? size : (px <= 48 ? 's' : px <= 100 ? 'm' : px <= 190 ? 'l' : 'xl');
    var bob = opts.bob != null ? !!opts.bob : (sizeCls !== 's' && !mini);
    var src = validSrc(opts.src) ? opts.src : get(m.id);
    var kind = headKind(src);
    var c = OUTFITS[m.outfit].c;
    var g = mini ? MINI_GEOM : headGeom(m.fig, kind);
    var lift = opts.crown ? crownLift(g, kind) : 0;
    var delay = -((hash(m.id || m.name) % 2400) / 1000).toFixed(2);
    var style = 'font-size:' + (px / 10).toFixed(2) + 'px;--av-c:' + c + ';--av-bg:' + pastel(c) + ';--av-d:' + delay + 's' + (lift ? ';margin-top:' + lift.toFixed(2) + 'em' : '');
    return '<span class="av av-' + sizeCls + (mini ? ' av-mini' : '') + (bob ? ' av-bob' : '') + (opts.crown ? ' av-crowned' : '') + (src ? ' av-has' : '') + (opts.cls ? ' ' + esc(opts.cls) : '') +
      '" data-avid="' + esc(m.id) + '" data-avname="' + esc(m.name) + '" data-avout="' + m.outfit + '" data-avacc="' + m.acc + '" data-avbody="' + m.fig + '" data-avsty="' + m.style + '"' +
      (opts.src ? ' data-avsrc="1"' : '') + (plain ? ' data-avplain="1"' : '') + ' style="' + esc(style) + '"' +
      (opts.label ? ' role="img" aria-label="' + esc(m.name) + '"' : ' aria-hidden="true"') + '>' +
      (mini ? '' : '<span class="av-bodyl">' + bodyLayer(m.fig, m.outfit, plain) + '</span><span class="av-accl">' + accLayer(m.acc, m.fig, plain) + '</span>') +
      '<span class="av-head av-k-' + kind + '"' + (mini ? '' : ' style="' + headStyle(g) + '"') + '>' + headInner(m, src, plain) + (opts.crown ? plainIf(crownSvg(), plain) : '') + '</span>' +
      '</span>';
  }

  // Redraw avatars already on screen: one player's (after a load / save) or all (art missing).
  function refreshEl(el, id) {
    var head = el.querySelector('.av-head');
    if (!head || el.getAttribute('data-avsrc')) return;
    var fig = el.getAttribute('data-avbody'), colour = el.getAttribute('data-avout');
    if (!validFig(fig)) fig = 'neutral-jadejacket';
    if (!has(OUTFITS, colour)) colour = BODIES[fig].c;
    var m = { name: el.getAttribute('data-avname') || '' };
    var src = get(id), plain = !!el.getAttribute('data-avplain'), kind = headKind(src);
    var mini = el.classList.contains('av-mini'), crowned = el.classList.contains('av-crowned');
    head.className = 'av-head av-k-' + kind;
    head.innerHTML = headInner(m, src, plain) + (crowned ? plainIf(crownSvg(), plain) : '');
    var g = mini ? MINI_GEOM : headGeom(fig, kind);
    if (!mini) head.setAttribute('style', headStyle(g));
    if (crowned) el.style.marginTop = crownLift(g, kind).toFixed(2) + 'em';
    if (src) el.classList.add('av-has'); else el.classList.remove('av-has');
    var b = el.querySelector('.av-bodyl'), a = el.querySelector('.av-accl');
    if (b) b.innerHTML = bodyLayer(fig, colour, plain);
    if (a) a.innerHTML = accLayer(el.getAttribute('data-avacc') || 'none', fig, plain);
  }
  function refreshDom(id) {
    try {
      if (!id || !HAS_DOM || !document.querySelectorAll) return;
      var safe = String(id).replace(/["\\]/g, '');
      var els = document.querySelectorAll('.av[data-avid="' + safe + '"]');
      for (var i = 0; i < els.length; i++) refreshEl(els[i], id);
    } catch (e) { /* ignore */ }
  }
  function refreshAll() {
    try {
      if (!HAS_DOM || !document.querySelectorAll) return;
      var els = document.querySelectorAll('.av[data-avid]');
      for (var i = 0; i < els.length; i++) refreshEl(els[i], els[i].getAttribute('data-avid'));
    } catch (e) { /* ignore */ }
  }

  // ---------- body style + outfit picker (editor, join screen, lab) ----------
  // Buttons carry data-pickstyle / data-pickfig; pass the click to applyPick(meta, 'style' | 'fig', value).
  function pickerHTML(meta, opts) {
    opts = opts || {};
    var m = metaFor(meta, true);
    var list = FIGS_BY_STYLE[m.style] || FIGS_BY_STYLE.neutral;
    var tpx = opts.compact ? 48 : 56;
    return '<div class="av-pick' + (opts.compact ? ' av-pick-compact' : '') + '">' +
      '<div class="av-sec"' + zhAttr() + '>' + tr('Body style', '体型') + '</div>' +
      '<div class="av-styles" role="group" aria-label="' + tr('Body style', '体型') + '">' + STYLE_KEYS.map(function (k) {
        return '<button class="chip av-opt av-style" type="button" data-pickstyle="' + k + '" aria-pressed="' + (m.style === k) + '"' + zhAttr() + '>' +
          tr(STYLES[k].en, STYLES[k].zh) + '</button>';
      }).join('') + '</div>' +
      '<div class="av-sec"' + zhAttr() + '>' + tr('Outfit', '服装') + '</div>' +
      '<div class="av-figs" role="group" aria-label="' + tr('Outfit', '服装') + '">' + list.map(function (f) {
        var L = figLabel(f);
        var nm = tr(L.en, L.zh); // the hanbok keeps its Korean name 한복 in both languages
        // Neutral shows both cuts of Hanfu / Hanbok / red jacket / knit: say which is which.
        var twin = list.filter(function (g) { var G = figLabel(g); return G.en === L.en; }).length > 1;
        if (twin && BODIES[f] && STYLES[BODIES[f].s]) nm += ' (' + tr(STYLES[BODIES[f].s].en.toLowerCase(), STYLES[BODIES[f].s].zh) + ')';
        return '<button class="av-fig" type="button" data-pickfig="' + f + '" aria-pressed="' + (m.fig === f) + '" aria-label="' +
          esc(nm + (L.ko ? ' ' + L.ko : '')) + '">' +
          avatarHTML({ id: m.id, name: m.name, outfit: BODIES[f].c, acc: 'none', fig: f, style: m.style }, tpx, { bob: false, thumb: true }) +
          '<span class="av-fig-n" aria-hidden="true"' + zhAttr() + '>' + esc(nm) + (L.ko ? ' <span lang="ko">' + L.ko + '</span>' : '') + '</span></button>';
      }).join('') + '</div></div>';
  }
  // Returns { style, fig, outfit (matching colour) } after a tap on the picker.
  function applyPick(meta, kind, value) {
    var m = metaFor(meta, true), out = { style: m.style, fig: m.fig, outfit: m.outfit };
    if (kind === 'style' && validStyle(value)) {
      out.style = value;
      var list = FIGS_BY_STYLE[value];
      if (list.indexOf(out.fig) < 0) {
        var same = value + '-' + BODIES[out.fig].o;   // keep the same outfit when that style has it
        out.fig = list.indexOf(same) >= 0 ? same : list[0];
      }
    } else if (kind === 'fig' && validFig(value)) {
      out.fig = value;
      if ((FIGS_BY_STYLE[out.style] || []).indexOf(value) < 0) out.style = BODIES[value].s;
    } else return out;
    out.outfit = BODIES[out.fig].c;
    return out;
  }

  // ---------- styles (injected once) ----------
  if (PD.css) PD.css('pd-avatar',
    /* ===== AVATAR BLOCK (owned by avatar.js: painted figurines + selfie heads) ===== */
    '.av{position:relative;display:inline-block;flex:0 0 auto;width:10em;height:' + BOX_H + 'em;vertical-align:middle;line-height:1;-webkit-user-select:none;user-select:none;}' +
    '.av-bodyl,.av-accl{position:absolute;left:0;top:0;width:10em;height:' + BOX_H + 'em;display:block;pointer-events:none;}' +
    '.av-body,.av-acc-svg,.av-art{position:absolute;left:0;top:0;width:10em;height:' + BOX_H + 'em;display:block;overflow:visible;}' +
    '.av-art-body{object-fit:contain;object-position:50% 100%;max-width:none;}' +
    '.av-head{position:absolute;left:1.5em;top:0;width:7em;height:7em;transform-origin:50% 90%;display:flex;align-items:center;justify-content:center;}' +
    '.av-photo{width:100%;height:100%;display:block;pointer-events:none;}' +
    '.av-k-cutout .av-photo{object-fit:contain;filter:drop-shadow(0 .16em .1em rgba(29,47,42,.28));}' +
    '.av-k-round{border-radius:50%;background:var(--av-bg,' + BLUSH + ');box-shadow:0 0 0 .2em ' + IVORY + ',0 .26em .45em rgba(29,47,42,.24);}' +
    '.av-k-round .av-photo{border-radius:50%;object-fit:cover;}' +
    '.av-dumpsvg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;}' +
    '.av-k-dump{filter:drop-shadow(0 .14em .1em rgba(29,47,42,.2));}' +
    // the initial is a little name tag low on the face, between the blush cheeks, so the eyes and blush stay visible
    '.av-init{position:absolute;left:0;right:0;top:77%;transform:translateY(-50%);text-align:center;pointer-events:none;line-height:1;}' +
    '.av-init::before{content:attr(data-init);display:inline-block;font-family:var(--font-head,"Baloo 2","Fredoka",system-ui,sans-serif);font-weight:700;font-size:1.6em;color:#33463F;line-height:1.05;' +
      'padding:0 .24em;border-radius:.6em;background:rgba(255,255,255,.55);}' +
    '.av-mini{width:10em;height:10em;}' +
    '.av-mini .av-head{left:0;top:0;width:10em;height:10em;}' +
    '.av-mini .av-init::before{font-size:2.3em;}' +
    // crown sits on the head (size and place relative to the head square; the box gets a matching margin-top inline)
    '.av-crown{position:absolute;left:50%;top:' + (CROWN_TOP.cutout * 100) + '%;width:56%;height:auto;transform:translateX(-50%) rotate(-6deg);overflow:visible;}' +
    '.av-k-dump .av-crown{top:' + (CROWN_TOP.dump * 100) + '%;width:60%;}' +
    '.av-k-round .av-crown{top:' + (CROWN_TOP.round * 100) + '%;}' +
    '.av-bob .av-head{animation:av-bob 2.4s ease-in-out infinite;animation-delay:var(--av-d,0s);}' +
    '@keyframes av-bob{0%,100%{transform:translateY(0) rotate(-4deg);}50%{transform:translateY(.28em) rotate(4deg);}}' +
    '@media (prefers-reduced-motion: reduce){.av-bob .av-head{animation:none;}}' +
    // places in the app
    '.av-btn{-webkit-appearance:none;appearance:none;position:relative;border:0;background:' + MINT + ';border-radius:18px;padding:4px 6px 2px;flex:0 0 auto;min-width:56px;min-height:56px;display:inline-flex;align-items:flex-end;justify-content:center;cursor:pointer;}' +
    '.av-btn .av-cam{position:absolute;right:-4px;bottom:-4px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px ' + JADE + ';display:flex;align-items:center;justify-content:center;font-size:13px;line-height:1;}' +
    '.av-btn:active{transform:translateY(2px);}' +
    '.players-list .av-btn .seat{position:absolute;left:-6px;top:-6px;width:24px;height:24px;flex:none;font-size:13px;margin:0;z-index:1;box-shadow:0 0 0 2px #fff;}' +
    '.av-hint{font-size:15px;font-weight:700;color:var(--ink-soft,#4B5E57);}' +
    '.has-av .av{margin:-6px 8px -6px -10px;}' +
    '.chip.has-av,.pts-chip.has-av{display:inline-flex;align-items:center;justify-content:center;}' +
    '.has-av .av-mini{margin:0 6px 0 -4px;}' +
    '.bar-row .bname .av{margin:-6px 0;}' +
    '.reveal-row .av{margin:-8px 0;}' +
    '.spin-who.with-av{display:flex;align-items:center;justify-content:center;gap:12px;text-align:left;}' +
    '.spin-who.with-av .name{font-size:36px;}' +
    '.pd-cover-av{margin:0 auto 6px;filter:drop-shadow(0 8px 14px rgba(29,47,42,.3));}' +
    '.pd-cover.has-photo .pd-cover-av{margin-bottom:0;}.pd-cover.has-photo .pd-cover-av .av{font-size:8.5px;}' +
    '.pd-cover.has-photo:has(.pd-cover-av) .pd-cover-photo img{max-height:26vh;}' +
    '.win-avs{display:flex;justify-content:center;align-items:flex-end;gap:10px;flex-wrap:wrap;}' +
    '.pod .av{margin-bottom:-4px;}' +
    '.av-inline{display:inline-flex;align-items:center;gap:6px;vertical-align:middle;}' +
    '.pz-av{display:flex;justify-content:center;margin:0 0 6px;}' +
    '.bar-av{display:inline-flex;align-items:center;margin-right:6px;}.bar-av:empty{display:none;}' +
    '.btn.has-av .av,.chip.has-av .av{margin:-4px 2px -4px -6px;}' +
    // body style + outfit picker
    '.av-pick{display:flex;flex-direction:column;gap:8px;min-width:0;max-width:100%;}' +
    '.join-av .stack{min-width:0;flex:1 1 auto;}' +
    '.av-py{font-weight:600;font-size:.85em;color:var(--ink-muted,#33463F);}' +
    '.av-styles{display:flex;gap:8px;flex-wrap:wrap;}' +
    '.av-figs{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;}' +
    '.av-fig{-webkit-appearance:none;appearance:none;border:0;border-radius:16px;background:rgba(255,255,255,.85);box-shadow:inset 0 0 0 2px rgba(42,126,102,.2);color:' + INK + ';font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;min-width:0;min-height:48px;padding:6px 4px 8px;cursor:pointer;}' +
    '.av-fig[aria-pressed="true"]{background:' + MINT + ';box-shadow:inset 0 0 0 3px ' + JADE + ';}' +
    '.av-fig:focus-visible{outline:3px solid ' + JADE + ';outline-offset:2px;}' +
    '.av-fig-n{font-size:13px;font-weight:700;line-height:1.15;text-align:center;color:' + INK + ';}' +
    '.av-fig-zh{display:block;font-weight:600;color:var(--ink-muted,#33463F);}' +
    '.av-pick-compact .av-figs{display:flex;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;padding-bottom:4px;max-width:100%;}' +
    '.av-pick-compact .av-fig{flex:0 0 80px;scroll-snap-align:start;}' +
    '.av-pick-compact .av-fig-n{font-size:12px;}' +
    // editor
    '.av-ed{position:fixed;top:0;right:0;bottom:0;left:0;overscroll-behavior:contain;background:rgba(29,47,42,.45);z-index:700;display:flex;align-items:flex-end;justify-content:center;padding:calc(var(--safe-t,0px) + 12px) 0 0;}' +
    '.av-ed-card{background:var(--paper,' + IVORY + ');color:' + INK + ';width:100%;max-width:480px;max-height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;border-radius:28px 28px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:10px;box-shadow:0 -10px 30px rgba(29,47,42,.25);}' +
    '.av-ed-top{display:flex;align-items:center;justify-content:' + (FLAVOR === 'room' ? 'space-between' : 'flex-start') + ';gap:10px;}' +
    '.av-ed-top .title{font-size:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.av-ed-x{-webkit-appearance:none;appearance:none;border:0;width:48px;height:48px;border-radius:16px;background:' + BLUSH + ';color:#A63A31;font-size:26px;font-weight:800;flex:0 0 48px;' + (FLAVOR === 'room' ? '' : 'order:-1;') + '}' +
    '.av-ed-prev{display:flex;justify-content:center;padding:6px 0 2px;}' +
    '.av-file{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;}' +
    '.av-file input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer;}' +
    '.av-file-row{display:flex;gap:10px;}.av-file-row .btn{flex:1 1 0;min-width:0;font-size:17px;padding-left:8px;padding-right:8px;}' +
    '.av-sec{font-weight:800;font-size:17px;margin-top:4px;}' +
    '.av-swatches{display:flex;gap:10px;flex-wrap:wrap;}' +
    '.av-sw{-webkit-appearance:none;appearance:none;width:48px;height:48px;border-radius:50%;border:3px solid ' + IVORY + ';box-shadow:0 0 0 2px rgba(29,47,42,.25),0 3px 0 rgba(29,47,42,.15);padding:0;}' +
    '.av-sw[aria-pressed="true"]{box-shadow:0 0 0 3px ' + IVORY + ',0 0 0 6px ' + JADE + ';}' +
    '.av-accs,.av-opts{display:flex;gap:8px;flex-wrap:wrap;}' +
    '.av-acc,.av-opt{-webkit-appearance:none;appearance:none;border:0;border-radius:999px;background:' + MINT + ';color:' + INK + ';font:inherit;font-weight:700;min-height:48px;font-size:16px;padding:6px 14px;cursor:pointer;}' +
    '.av-opt[disabled]{opacity:.45;cursor:default;}' +
    '.av-opt[aria-pressed="true"],.av-acc[aria-pressed="true"]{background:' + JADE + ';color:#fff;}' +
    '.av-msg{font-size:15px;font-weight:700;color:var(--ink-soft,#4B5E57);min-height:1em;}' +
    '.av-intro{font-size:20px;font-weight:800;line-height:1.3;margin:4px 0 2px;}' +
    '.av-small{font-size:14px;color:var(--ink-soft,#4B5E57);font-weight:600;}' +
    '.av-stage{position:relative;width:min(100%,330px,44vh);margin:0 auto;aspect-ratio:1/1;border-radius:24px;overflow:hidden;background:' + INK + ';touch-action:none;}' +
    '.av-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab;}' +
    '.av-adj{display:flex;gap:10px;align-items:center;}' +
    '.av-adj .av-stage{flex:1 1 auto;}' +
    '.av-adj-prev{flex:0 0 auto;display:flex;align-items:flex-end;justify-content:center;width:88px;}' +
    '.av-zoom{display:flex;align-items:center;gap:10px;font-weight:800;}' +
    '.av-zoom input{flex:1;accent-color:' + JADE + ';height:36px;}' +
    '.av-row{display:flex;gap:10px;}.av-row .btn{flex:1 1 0;min-width:0;}.av-row .av-rot{flex:0 0 64px;font-size:26px;padding:0;}' +
    '.av-busy{display:flex;flex-direction:column;align-items:center;gap:12px;padding:18px 0;text-align:center;}' +
    '.av-busy .av{animation:av-wait 1.1s ease-in-out infinite;}' +
    '@keyframes av-wait{0%,100%{transform:translateY(0);}50%{transform:translateY(-10px);}}' +
    '@media (prefers-reduced-motion: reduce){.av-busy .av{animation:none;}}'
    /* ===== END AVATAR BLOCK ===== */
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
  function newCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  // Upright working copy, at most maxDim on its long side.
  function toWorkCanvas(src, maxDim, quarterTurns) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    if (!w || !h) throw new Error('empty image');
    var k = Math.min(1, maxDim / Math.max(w, h));
    var dw = Math.max(1, Math.round(w * k)), dh = Math.max(1, Math.round(h * k));
    var q = ((quarterTurns || 0) % 4 + 4) % 4;
    var c = newCanvas(q % 2 ? dh : dw, q % 2 ? dw : dh);
    var g = c.getContext('2d');
    g.save();
    g.translate(c.width / 2, c.height / 2);
    g.rotate(q * Math.PI / 2);
    g.drawImage(src, -dw / 2, -dh / 2, dw, dh);
    g.restore();
    return c;
  }
  var raf = typeof window.requestAnimationFrame === 'function' ? function (f) { return window.requestAnimationFrame(f); } : function (f) { return setTimeout(f, 16); };

  // ---------- the cutter: MediaPipe Tasks Vision, loaded at runtime, on-device ----------
  var MP_VER = '0.10.14';
  var MP_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VER;
  var MP_REMOTE_MODELS = {
    face: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
    selfie: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
    multi: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite'
  };
  // Self-hosted copy (vendor/mediapipe next to index.html) is tried first, so the cutout works
  // even where the CDN is blocked; the CDN is the fallback (and the only source inside Claude).
  function mpLocalBase() {
    try { return new URL('vendor/mediapipe', location.href).href.replace(/\/$/, ''); } catch (e) { return ''; }
  }
  var MP_SOURCES = (function () {
    var list = [], loc = (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) ? mpLocalBase() : '';
    if (loc) list.push({ base: loc, models: { face: loc + '/models/blaze_face_short_range.tflite', selfie: loc + '/models/selfie_segmenter.tflite', multi: loc + '/models/selfie_multiclass_256x256.tflite' } });
    list.push({ base: MP_CDN, models: MP_REMOTE_MODELS });
    return list;
  })();
  var MODELS = MP_SOURCES[0].models;
  var cutState = { state: 'idle', engine: '', err: '' }; // idle | loading | ready | failed | off
  var visionP = null, faceP = null, segP = {};
  function cutOff() {
    try {
      if (window.PD_NO_CUTOUT === true) return 'off';
      if (typeof location !== 'undefined' && /[?&]nocut=1(&|$)/.test(location.search || '')) return 'off';
      if (typeof Promise === 'undefined' || typeof WebAssembly === 'undefined') return 'old browser';
    } catch (e) { /* ignore */ }
    return '';
  }
  function dynImport(u) {
    try { return (new Function('u', 'return import(u)'))(u); } catch (e) { return Promise.reject(e); }
  }
  function withTimeout(p, ms, what) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout ' + what)); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function visionFrom(i) {
    var src = MP_SOURCES[i];
    return dynImport(src.base + '/vision_bundle.mjs').then(function (mp) {
      if (!mp || !mp.FilesetResolver || !mp.ImageSegmenter || !mp.FaceDetector) throw new Error('cutter script looks wrong');
      return mp.FilesetResolver.forVisionTasks(src.base + '/wasm').then(function (fs) { MODELS = src.models; return { mp: mp, fs: fs }; });
    }).catch(function (e) {
      if (i + 1 < MP_SOURCES.length) return visionFrom(i + 1);
      throw e;
    });
  }
  function vision() {
    if (!visionP) {
      visionP = visionFrom(0);
      visionP.catch(function () { visionP = null; });
    }
    return visionP;
  }
  // which: 'selfie' (small, default) | 'multi' (hair + face classes, sharper, ~16 MB)
  function loadCutter(which) {
    which = which === 'multi' ? 'multi' : 'selfie';
    var off = cutOff();
    if (off) { cutState.state = 'off'; cutState.err = off; return Promise.reject(new Error(off)); }
    if (segP[which]) return segP[which];
    cutState.state = 'loading'; cutState.err = '';
    var p = withTimeout(vision().then(function (v) {
      if (!faceP) {
        faceP = v.mp.FaceDetector.createFromOptions(v.fs, { baseOptions: { modelAssetPath: MODELS.face, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.45 });
        faceP.catch(function () { faceP = null; });
      }
      return Promise.all([faceP, v.mp.ImageSegmenter.createFromOptions(v.fs, {
        baseOptions: { modelAssetPath: MODELS[which], delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
      })]);
    }), which === 'multi' ? 120000 : 45000, 'loading the cutter');
    segP[which] = p.then(function (r) {
      cutState.state = 'ready'; cutState.engine = which;
      return { face: r[0], seg: r[1], which: which };
    }, function (e) {
      segP[which] = null;
      cutState.state = 'failed'; cutState.err = String(e && e.message || e);
      throw e;
    });
    return segP[which];
  }
  function preloadCutter() { loadCutter('selfie').catch(function () { /* the fallback handles it */ }); }

  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function boxBlur(src, w, h) { // one separable 3x3 box blur pass
    var tmp = new Float32Array(src.length), out = new Float32Array(src.length), x, y, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      tmp[i] = (src[i] + src[y * w + Math.max(0, x - 1)] + src[y * w + Math.min(w - 1, x + 1)]) / 3;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      out[i] = (tmp[i] + tmp[Math.max(0, y - 1) * w + x] + tmp[Math.min(h - 1, y + 1) * w + x]) / 3;
    }
    return out;
  }
  function readMasks(seg, canvas) {
    var out = null;
    function grab(r) {
      if (!r || !r.confidenceMasks || !r.confidenceMasks.length) return null;
      var list = [], mw = 0, mh = 0;
      for (var i = 0; i < r.confidenceMasks.length; i++) {
        var mk = r.confidenceMasks[i];
        list.push(new Float32Array(mk.getAsFloat32Array()));
        mw = mk.width; mh = mk.height;
      }
      return { list: list, w: mw, h: mh };
    }
    var ret = seg.segment(canvas, function (r) { out = grab(r); });
    if (!out && ret) { out = grab(ret); try { ret.close(); } catch (e) { /* ignore */ } }
    if (!out) throw new Error('no mask');
    return out;
  }
  // Run the cutter on a work canvas. Resolves { canvas (work size, transparent background), box, face, engine }.
  function runCut(t, work) {
    var seg = toWorkCanvas(work, 512, 0);
    var det = t.face.detect(seg);
    var faces = (det && det.detections) || [];
    if (!faces.length) throw new Error('noface');
    var fb = null;
    faces.forEach(function (d) { var b = d.boundingBox; if (b && (!fb || b.width * b.height > fb.width * fb.height)) fb = b; });
    if (!fb || fb.width < 8) throw new Error('noface');
    var M = readMasks(t.seg, seg);
    var mw = M.w || seg.width, mh = M.h || seg.height, n = mw * mh;
    var sx = mw / seg.width, sy = mh / seg.height;
    var fx = fb.originX * sx, fy = fb.originY * sy, fw = fb.width * sx, fh = fb.height * sy;
    var a = new Float32Array(n), i, x, y;
    if (M.list.length >= 6) { // multiclass: 1 hair, 3 face skin, 5 accessories (glasses, hats)
      for (i = 0; i < n; i++) a[i] = Math.min(1, M.list[1][i] + M.list[3][i] + 0.8 * M.list[5][i]);
    } else {
      var p = M.list[M.list.length - 1];
      for (i = 0; i < n; i++) a[i] = p[i];
      // make sure "1" means person: the face box must be brighter than the photo's border
      var inS = 0, inN = 0, edS = 0, edN = 0;
      for (y = Math.max(0, Math.round(fy + fh * 0.3)); y < Math.min(mh, fy + fh * 0.7); y++) for (x = Math.max(0, Math.round(fx + fw * 0.3)); x < Math.min(mw, fx + fw * 0.7); x++) { inS += a[y * mw + x]; inN++; }
      for (x = 0; x < mw; x++) { edS += a[x]; edN++; }
      for (y = 0; y < mh; y++) { edS += a[y * mw] + a[y * mw + mw - 1]; edN += 2; }
      if (inN && edN && inS / inN < edS / edN) for (i = 0; i < n; i++) a[i] = 1 - a[i];
    }
    // keep only this head: a soft oval around the face, faded out just under the chin
    var cx = fx + fw / 2, cy = fy + fh * 0.3, rx = fw * 0.95, ry = fh * 1.18, chin = fy + fh * 1.04;
    for (y = 0; y < mh; y++) {
      var cf = 1 - smooth(chin - fh * 0.04, chin + fh * 0.12, y);
      var dy = (y - cy) / ry;
      for (x = 0; x < mw; x++) {
        i = y * mw + x;
        if (!a[i]) continue;
        var dx = (x - cx) / rx;
        a[i] *= cf * (1 - smooth(1, 1.35, dx * dx + dy * dy));
      }
    }
    a = boxBlur(boxBlur(a, mw, mh), mw, mh);
    var x0 = mw, y0 = mh, x1 = -1, y1 = -1, cnt = 0;
    var mc = newCanvas(mw, mh), mg = mc.getContext('2d');
    var im = mg.createImageData(mw, mh), d = im.data;
    for (y = 0; y < mh; y++) for (x = 0; x < mw; x++) {
      i = y * mw + x;
      var v = a[i];
      if (v > 0.35) { cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      d[i * 4] = 255; d[i * 4 + 1] = 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, v * 1.15)) * 255);
    }
    if (cnt < n * 0.01 || x1 < 0) throw new Error('nomask');
    mg.putImageData(im, 0, 0);
    var out = newCanvas(work.width, work.height), og = out.getContext('2d');
    og.drawImage(work, 0, 0);
    og.globalCompositeOperation = 'destination-in';
    og.imageSmoothingEnabled = true;
    og.drawImage(mc, 0, 0, work.width, work.height);
    og.globalCompositeOperation = 'source-over';
    var kx = work.width / mw, ky = work.height / mh;
    return {
      canvas: out, engine: t.which,
      box: { x: x0 * kx, y: y0 * ky, w: (x1 - x0 + 1) * kx, h: (y1 - y0 + 1) * ky },
      face: { x: fx * kx, y: fy * ky, w: fw * kx, h: fh * ky }
    };
  }
  function autoCut(work, which) {
    return loadCutter(which).then(function (t) { return runCut(t, work); });
  }

  // ---------- head export ----------
  // A light watercolor tint on the photo: softer colors, shadows pulled toward the garden ink, warm highlights.
  // The small posterize step also keeps the PNG light enough to send to the big screen.
  function paintPixels(g, w, h) {
    var im, d;
    try { im = g.getImageData(0, 0, w, h); } catch (e) { return; }
    d = im.data;
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var r = d[i], gg = d[i + 1], b = d[i + 2];
      var l = 0.299 * r + 0.587 * gg + 0.114 * b;
      r += (l - r) * 0.12; gg += (l - gg) * 0.12; b += (l - b) * 0.12;
      var t = Math.pow(1 - l / 255, 2) * 0.35;
      r = r * (1 - t) + 29 * t; gg = gg * (1 - t) + 47 * t; b = b * (1 - t) + 42 * t;
      var hl = l / 255;
      r += 5 * hl; b -= 4 * hl;
      d[i] = Math.max(0, Math.min(255, Math.round(r / 5) * 5));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(gg / 5) * 5));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(b / 5) * 5));
      if (d[i + 3] < 250) d[i + 3] = Math.round(d[i + 3] / 8) * 8;
    }
    g.putImageData(im, 0, 0);
  }
  // Paper-white sticker edge around a cut-out (hides small cutter mistakes and reads as a figurine).
  function stickerEdge(src, size) {
    var out = newCanvas(size, size), g = out.getContext('2d');
    var sil = newCanvas(size, size), sg = sil.getContext('2d');
    sg.drawImage(src, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = IVORY;
    sg.fillRect(0, 0, size, size);
    var r = Math.max(2, size * 0.018);
    for (var k = 0; k < 16; k++) {
      var an = k / 16 * Math.PI * 2;
      g.drawImage(sil, Math.cos(an) * r, Math.sin(an) * r);
    }
    g.drawImage(src, 0, 0);
    return out;
  }
  function encodeHead(c) {
    var png = '';
    try { png = c.toDataURL('image/png'); } catch (e) { return ''; }
    if (validSrc(png) && png.length <= SEND_LIMIT) return png;
    var qs = [0.9, 0.8, 0.7];
    for (var i = 0; i < qs.length; i++) {
      var w = '';
      try { w = c.toDataURL('image/webp', qs[i]); } catch (e) { w = ''; }
      if (!/^data:image\/webp/i.test(w)) break; // this browser can't write WebP (iPhone Safari): try a smaller PNG
      if (w.length <= SEND_LIMIT) return w;
    }
    return '';
  }

  // ---------- the editor ----------
  /**
   * PD.avatar.openEditor(player, { onChange(meta {outfit, acc, style, fig}), onClose(), track(el) })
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

    function emitMeta() {
      try { if (typeof o.onChange === 'function') o.onChange({ outfit: m.outfit, acc: m.acc, style: m.style, fig: m.fig }); } catch (e) { console.warn(e); }
    }
    function changeMeta(k, v) { m[k] = v; emitMeta(); }
    function focusX() { try { var b = ov.querySelector('.av-ed-x'); if (b) b.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }

    function mainView() {
      var has = !!get(id);
      ov.innerHTML =
        '<div class="av-ed-card" role="dialog" aria-modal="true" aria-label="' + tr('Figurine for ' + esc(m.name), esc(m.name) + '的小人像') + '">' +
        '<div class="av-ed-top"><div class="title">' + (m.name && m.name !== '?' ? esc(m.name) : tr('Your figurine', '你的小人像')) + '</div>' +
        '<button class="av-ed-x" type="button" data-avx="close" aria-label="' + tr('Close', '关闭') + '">&times;</button></div>' +
        (o.intro && !has ? '<div class="av-intro"' + zhAttr() + '>📸 ' + tr('First, a selfie! Your face goes on your little figurine.', '先来张自拍！你的脸会放在小人像上。') + '</div>'
          : '<div class="av-small"' + zhAttr() + '>' + tr('Make your figurine', '做你的小人像') + '</div>') +
        '<div class="av-ed-prev">' + avatarHTML(m, 124, { label: true }) + '</div>' +
        '<div class="av-file-row">' +
        '<label class="btn primary av-file">' + tr('Take a selfie', '自拍') + '<input type="file" accept="image/*" capture="user" data-avfile="cam" aria-label="' + tr('Take a selfie', '自拍') + '"></label>' +
        '<label class="btn ghost av-file">' + tr('Choose a photo', '选照片') + '<input type="file" accept="image/*" data-avfile="lib" aria-label="' + tr('Choose a photo', '选照片') + '"></label>' +
        '</div>' +
        '<div class="av-small"' + zhAttr() + '>' + tr('We cut your face out right here on this phone. The photo never goes online.', '在手机上自动抠出你的脸，照片不会上传。') + '</div>' +
        (has ? '<button class="btn ghost wide" type="button" data-avx="rmphoto">' + tr('Remove photo', '删除照片') + '</button>' : '') +
        pickerHTML(m) +
        '<div class="av-sec"' + zhAttr() + '>' + tr('New Year extra', '新年小物') + '</div>' +
        '<div class="av-accs">' + ACC_KEYS.map(function (k) {
          return '<button class="chip av-acc" type="button" data-avacc="' + k + '" aria-pressed="' + (m.acc === k) + '"' + zhAttr() + '>' + tr(ACCS[k].en, ACCS[k].zh) + '</button>';
        }).join('') + '</div>' +
        '<div class="av-msg" role="status">' + esc(msg) + '</div>' +
        '<button class="btn ' + (o.intro && !has ? 'ghost' : 'gold') + ' wide" type="button" data-avx="close">' + (o.intro && !has ? tr('Skip for now', '先跳过') : tr('Done', '好了')) + '</button>' +
        '</div>';
      msg = '';
      wireMain();
      focusX();
    }

    function wireMain() {
      var card = ov.querySelector('.av-ed-card');
      card.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target : null;
        if (!t) return;
        var b = t.closest('[data-avx],[data-pickstyle],[data-pickfig],button[data-avacc]');
        if (!b) return;
        if (b.hasAttribute('data-pickstyle') || b.hasAttribute('data-pickfig')) {
          PD.sfx && PD.sfx('tap');
          var st = b.hasAttribute('data-pickstyle');
          var r = applyPick(m, st ? 'style' : 'fig', b.getAttribute(st ? 'data-pickstyle' : 'data-pickfig'));
          m.style = r.style; m.fig = r.fig; m.outfit = r.outfit;
          emitMeta();
          var keepY = 0; try { keepY = ov.querySelector('.av-ed-card').scrollTop; } catch (e) { /* ignore */ }
          mainView();
          try { ov.querySelector('.av-ed-card').scrollTop = keepY; var nb = ov.querySelector('[data-pick' + (st ? 'style' : 'fig') + '="' + (st ? r.style : r.fig) + '"]'); if (nb) nb.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
          return;
        }
        if (b.hasAttribute('data-avacc')) { PD.sfx && PD.sfx('tap'); changeMeta('acc', b.getAttribute('data-avacc')); mainView(); return; }
        var a = b.getAttribute('data-avx');
        if (a === 'close') { PD.sfx && PD.sfx('tap'); close(); return; }
        if (a === 'rmphoto') { PD.sfx && PD.sfx('skip'); remove(id); msg = tr('Photo removed.', '照片已删除。'); mainView(); return; }
      });
      var inputs = ov.querySelectorAll('[data-avfile]');
      for (var i = 0; i < inputs.length; i++) {
        // start fetching the cutter while the camera / photo picker is open
        inputs[i].addEventListener('click', preloadCutter);
        inputs[i].addEventListener('change', function () {
          var f = this.files && this.files[0];
          this.value = '';
          if (!f) return;
          if (f.type && !/^image\//.test(f.type)) { msg = tr('That file isn\'t a photo. Try another one.', '这不是照片，换一张试试。'); mainView(); return; }
          var el = ov.querySelector('.av-msg'); if (el) el.textContent = tr('Opening photo…', '打开照片…');
          readFileImage(f).then(function (img) {
            if (closed) return;
            var work;
            try { work = toWorkCanvas(img, 1400, 0); } catch (e) { msg = tr('Couldn\'t open that photo. Try another one.', '打不开这张照片，换一张试试。'); mainView(); return; }
            cutView(img, work, 0, 'selfie');
          }, function () {
            if (closed) return;
            msg = tr('Couldn\'t open that photo. Try another one.', '打不开这张照片，换一张试试。');
            mainView();
          });
        });
      }
    }

    // ----- automatic cutout (with a "do it by hand" escape) -----
    function cutView(img, work, turns, which) {
      var done = false;
      ov.innerHTML =
        '<div class="av-ed-card" role="dialog" aria-modal="true" aria-label="' + tr('Cutting out your face', '正在抠出你的脸') + '">' +
        '<div class="av-ed-top"><div class="title"' + zhAttr() + '>' + tr('Cutting you out…', '抠图中…') + '</div>' +
        '<button class="av-ed-x" type="button" data-avc="skip" aria-label="' + tr('Skip', '跳过') + '">&times;</button></div>' +
        '<div class="av-busy">' + avatarHTML(m, 96, { bob: false }) +
        '<div class="av-small"' + zhAttr() + '>' + tr('Finding your face and hair, right on this phone. The first time takes a few seconds to get the cutter.', '正在手机上找你的脸和头发，第一次要几秒钟。') + '</div></div>' +
        '<button class="btn ghost wide" type="button" data-avc="skip">' + tr('Skip, fit it by hand', '跳过，手动调整') + '</button>' +
        '</div>';
      focusX();
      ov.querySelector('.av-ed-card').addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-avc="skip"]') : null;
        if (!b || done) return;
        done = true;
        PD.sfx && PD.sfx('tap');
        adjustView(img, work, turns, null, tr('Fit your face in the circle.', '把脸放进圆圈。'));
      });
      autoCut(work, which).then(function (cut) {
        if (done || closed) return;
        done = true;
        adjustView(img, work, turns, cut, '');
      }, function (e) {
        if (done || closed) return;
        done = true;
        var why = String(e && e.message || '');
        adjustView(img, work, turns, null, why === 'noface' || why === 'nomask'
          ? tr('Couldn\'t find a face in that photo, so fit it by hand.', '没找到脸，请手动调整。')
          : tr('The auto cutout didn\'t load (offline or an older phone), so fit it by hand.', '自动抠图没加载（没网络或手机较旧），请手动调整。'));
      });
    }

    // ----- adjust: drag + zoom (+ cutout / round photo, watercolor tint) -----
    function adjustView(img, work, turns, cut, note) {
      var view = cut ? 'cut' : 'round';
      var paint = true;
      ov.innerHTML =
        '<div class="av-ed-card" role="dialog" aria-modal="true" aria-label="' + tr('Fit your head', '调整头像') + '">' +
        '<div class="av-ed-top"><div class="title"' + zhAttr() + '>' + tr('Fit your head', '调整头像') + '</div>' +
        '<button class="av-ed-x" type="button" data-avc="cancel" aria-label="' + tr('Cancel', '取消') + '">&times;</button></div>' +
        '<div class="av-small"' + zhAttr() + '>' + tr('Drag to move. Pinch or slide to zoom.', '拖动、缩放，把头放进框里。') + '</div>' +
        '<div class="av-adj"><div class="av-stage"><canvas aria-label="' + tr('Your photo in the head frame', '头像框里的照片') + '"></canvas></div><div class="av-adj-prev" aria-hidden="true"></div></div>' +
        '<div class="av-zoom"><span aria-hidden="true">−</span><input type="range" min="25" max="600" value="100" aria-label="' + tr('Zoom', '缩放') + '"><span aria-hidden="true">+</span></div>' +
        '<div class="av-opts">' +
          '<button class="chip av-opt" type="button" data-avc="v-cut"' + (cut ? '' : ' disabled') + '>✂️ ' + tr('Cutout', '抠图') + '</button>' +
          '<button class="chip av-opt" type="button" data-avc="v-round">⭕ ' + tr('Round photo', '圆形') + '</button>' +
          '<button class="chip av-opt" type="button" data-avc="paint">🎨 ' + tr('Watercolor tint', '水彩') + '</button>' +
          (cut && cut.engine === 'selfie' ? '<button class="chip av-opt" type="button" data-avc="sharper">✨ ' + tr('Sharper hair cutout', '更精细的头发抠图') + '</button>' : '') +
        '</div>' +
        '<div class="av-msg" role="status"></div>' +
        '<div class="av-row"><button class="btn ghost av-rot" type="button" data-avc="rotate" aria-label="' + tr('Rotate photo', '旋转照片') + '">↻</button>' +
        '<button class="btn gold" type="button" data-avc="save">' + tr('Save my head', '保存头像') + '</button></div>' +
        '</div>';
      var stage = ov.querySelector('.av-stage');
      var canvas = stage.querySelector('canvas');
      var slider = ov.querySelector('input[type="range"]');
      var prevEl = ov.querySelector('.av-adj-prev');
      var msgEl = ov.querySelector('.av-msg');
      function say(t) { if (msgEl) msgEl.textContent = t || ''; }
      say(note);
      var g = canvas.getContext && canvas.getContext('2d');
      if (!g) { msg = tr('This browser can\'t crop photos.', '这个浏览器不能裁剪照片。'); mainView(); return; }
      var dpr = Math.min(3, window.devicePixelRatio || 1);
      var S = 300;
      try { var r = stage.getBoundingClientRect(); if (r && r.width > 50) S = r.width; } catch (e) { /* ignore */ }
      canvas.width = Math.round(S * dpr); canvas.height = Math.round(S * dpr);
      var R = S * 0.4;              // half the head square, in stage px
      var sc = 1, ox = 0, oy = 0;   // scale (stage px per work px) and image-centre offset from the stage centre
      var base = 1;
      var checker = null;
      function src() { return view === 'cut' && cut ? cut.canvas : work; }
      function setBase() { base = (2 * R) / Math.min(work.width, work.height); }
      function fitRound() { setBase(); sc = base; ox = 0; oy = 0; }
      function fitCut() {
        setBase();
        var b = cut.box;
        sc = (0.9 * 2 * R) / Math.max(b.w, b.h, 1);
        ox = -((b.x + b.w / 2) - work.width / 2) * sc;
        oy = R * 0.88 - ((b.y + b.h) - work.height / 2) * sc; // chin near the bottom of the head square
      }
      function clamp() {
        if (view === 'round') {
          sc = Math.max(base, Math.min(base * 6, sc));
          var mx = Math.max(0, (work.width * sc - 2 * R) / 2), my = Math.max(0, (work.height * sc - 2 * R) / 2);
          ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
        } else {
          sc = Math.max(base * 0.25, Math.min(base * 6, sc));
          var lx = S / 2 + work.width * sc / 2 - 24, ly = S / 2 + work.height * sc / 2 - 24;
          ox = Math.max(-lx, Math.min(lx, ox)); oy = Math.max(-ly, Math.min(ly, oy));
        }
        slider.min = view === 'round' ? '100' : '25';
        slider.value = String(Math.round(sc / base * 100));
      }
      function setView(v) {
        view = v;
        if (v === 'cut' && cut) fitCut(); else fitRound();
        var bs = ov.querySelectorAll('[data-avc^="v-"],[data-avc="paint"]');
        for (var i = 0; i < bs.length; i++) {
          var k = bs[i].getAttribute('data-avc');
          bs[i].setAttribute('aria-pressed', String(k === 'paint' ? paint : k === 'v-' + view));
        }
        clamp(); redraw(); schedulePreview();
      }
      function checkerPattern() {
        if (checker) return checker;
        var c = newCanvas(16, 16), cg = c.getContext('2d');
        cg.fillStyle = IVORY; cg.fillRect(0, 0, 16, 16);
        cg.fillStyle = MINT; cg.fillRect(0, 0, 8, 8); cg.fillRect(8, 8, 8, 8);
        try { checker = g.createPattern(c, 'repeat'); } catch (e) { checker = MINT; }
        return checker;
      }
      var queued = false;
      function draw() {
        queued = false;
        if (closed) return;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        var w = work.width * sc, h = work.height * sc;
        var L = S / 2 + ox - w / 2, T = S / 2 + oy - h / 2;
        if (view === 'cut') {
          g.fillStyle = checkerPattern(); g.fillRect(0, 0, S, S);
          g.drawImage(src(), L, T, w, h);
          g.beginPath(); g.rect(0, 0, S, S); g.rect(S / 2 - R, S / 2 - R, 2 * R, 2 * R);
          g.fillStyle = 'rgba(29,47,42,.5)';
          try { g.fill('evenodd'); } catch (e) { g.fill(); }
          g.lineWidth = 3; g.strokeStyle = IVORY; g.strokeRect(S / 2 - R, S / 2 - R, 2 * R, 2 * R);
          // face guide + chin line
          g.save(); g.setLineDash([6, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(42,126,102,.85)';
          g.beginPath();
          if (g.ellipse) g.ellipse(S / 2, S / 2 + R * 0.12, R * 0.58, R * 0.74, 0, 0, Math.PI * 2); else g.arc(S / 2, S / 2 + R * 0.1, R * 0.66, 0, Math.PI * 2);
          g.stroke(); g.restore();
        } else {
          g.fillStyle = INK; g.fillRect(0, 0, S, S);
          g.drawImage(work, L, T, w, h);
          g.beginPath(); g.rect(0, 0, S, S); g.arc(S / 2, S / 2, R, 0, Math.PI * 2, true);
          g.fillStyle = 'rgba(29,47,42,.6)';
          try { g.fill('evenodd'); } catch (e) { g.fill(); }
          g.beginPath(); g.arc(S / 2, S / 2, R, 0, Math.PI * 2);
          g.lineWidth = 4; g.strokeStyle = IVORY; g.stroke();
          g.beginPath(); g.arc(S / 2, S / 2, R - 9, Math.PI * 0.2, Math.PI * 0.8);
          g.lineWidth = 2; g.strokeStyle = 'rgba(255,251,242,.45)'; g.stroke();
        }
      }
      function redraw() { if (!queued) { queued = true; raf(draw); } }

      // render the head at `size` px (transparent PNG source canvas)
      function renderHead(size) {
        var c = newCanvas(size, size), x = c.getContext('2d');
        var k = size / (2 * R);
        var w = work.width * sc, h = work.height * sc;
        var left = (S / 2 + ox - w / 2) - (S / 2 - R), top = (S / 2 + oy - h / 2) - (S / 2 - R);
        x.imageSmoothingEnabled = true;
        try { x.imageSmoothingQuality = 'high'; } catch (e) { /* ignore */ }
        x.drawImage(src(), left * k, top * k, w * k, h * k);
        if (paint) paintPixels(x, size, size);
        if (view === 'cut') return stickerEdge(c, size);
        // round photo: feathered circle, so it melts into the watercolor like a painted portrait
        x.globalCompositeOperation = 'destination-in';
        var gr = x.createRadialGradient(size / 2, size / 2, size * 0.42, size / 2, size / 2, size * 0.5);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(0, 0, size, size);
        x.globalCompositeOperation = 'source-over';
        return c;
      }
      function exportHead() {
        var sizes = [HEAD_PX, 224, 192, 160, 128];
        for (var i = 0; i < sizes.length; i++) {
          var url = encodeHead(renderHead(sizes[i]));
          if (url) return url;
        }
        return '';
      }
      var pvT = null;
      function schedulePreview() {
        if (pvT) clearTimeout(pvT);
        pvT = setTimeout(function () {
          pvT = null;
          if (closed || !prevEl) return;
          var u = '';
          try { u = renderHead(160).toDataURL('image/png'); } catch (e) { u = ''; }
          prevEl.innerHTML = u ? avatarHTML(m, 84, { src: u, bob: false }) : '';
        }, 120);
      }

      setView(view);
      draw();

      // pointers: one finger drags, two fingers pinch
      var pts = {};
      var pinch = null;
      function count() { return Object.keys(pts).length; }
      function pair() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }
      function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) || 1; }
      function startPinch() {
        var p = pair();
        pinch = { d: dist(p[0], p[1]), s: sc, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2 };
      }
      function zoomTo(ns) { var old = sc; sc = ns; clamp(); var k = sc / old; ox *= k; oy *= k; clamp(); }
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
          zoomTo(pinch.s * dist(q[0], q[1]) / pinch.d);
          var mx = (q[0].x + q[1].x) / 2, my = (q[0].y + q[1].y) / 2;
          ox += mx - pinch.mx; oy += my - pinch.my;
          pinch.mx = mx; pinch.my = my;
        } else if (count() === 1) {
          ox += p.x - px; oy += p.y - py;
        }
        clamp(); redraw();
      });
      function up(ev) {
        delete pts[ev.pointerId];
        if (count() === 2) startPinch(); else pinch = null;
        schedulePreview();
      }
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('wheel', function (ev) {
        if (ev.preventDefault) ev.preventDefault();
        zoomTo(sc * (ev.deltaY < 0 ? 1.08 : 1 / 1.08));
        redraw(); schedulePreview();
      }, { passive: false });
      slider.addEventListener('input', function () { zoomTo(base * (+slider.value || 100) / 100); redraw(); schedulePreview(); });

      var busy = false;
      ov.querySelector('.av-ed-card').addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-avc]') : null;
        if (!b || b.disabled || busy) return;
        var a = b.getAttribute('data-avc');
        if (a === 'cancel') { PD.sfx && PD.sfx('tap'); mainView(); return; }
        if (a === 'v-cut' || a === 'v-round') { PD.sfx && PD.sfx('tap'); setView(a === 'v-cut' ? 'cut' : 'round'); return; }
        if (a === 'paint') { PD.sfx && PD.sfx('tap'); paint = !paint; setView(view); return; }
        if (a === 'sharper') {
          busy = true; b.disabled = true;
          say(tr('Getting the sharper cutter (a bigger download, about 16 MB)…', '正在下载更精细的抠图工具（约16 MB）…'));
          autoCut(work, 'multi').then(function (c2) {
            busy = false;
            if (closed) return;
            cut = c2; if (b.parentNode) b.parentNode.removeChild(b);
            say(tr('Sharper cutout ready.', '更精细的抠图好了！')); setView('cut');
          }, function () {
            busy = false;
            if (closed) return;
            say(tr('The sharper cutter didn\'t load. Keeping this one.', '精细抠图没加载，保留现在的。'));
          });
          return;
        }
        if (a === 'rotate') {
          PD.sfx && PD.sfx('tap');
          turns = (turns + 1) % 4;
          try { work = toWorkCanvas(img, 1400, turns); } catch (e) { return; }
          if (!cut) { setView('round'); return; }
          busy = true;
          say(tr('Cutting again…', '重新抠图…'));
          autoCut(work, cut.engine).then(function (c2) { busy = false; if (closed) return; cut = c2; say(''); setView('cut'); },
            function () { busy = false; if (closed) return; cut = null; var vc = ov.querySelector('[data-avc="v-cut"]'); if (vc) vc.disabled = true; say(tr('Couldn\'t find a face this way up. Fit it by hand.', '这个方向找不到脸，请手动调整。')); setView('round'); });
          return;
        }
        if (a === 'save') {
          b.disabled = true;
          var out;
          try { out = exportHead(); } catch (e) { out = ''; }
          if (!out) { b.disabled = false; say(tr('Couldn\'t save that photo. Try another one.', '保存不了，换一张试试。')); return; }
          PD.sfx && PD.sfx('good');
          set(id, out).then(function (kept) {
            if (closed) return;
            msg = kept ? tr('Looking good!', '好看！') : tr('Saved for this session only — this browser won\'t keep photos after you close it.', '只保存到这次，关掉浏览器后照片不会保留。');
            mainView();
          });
        }
      });
    }

    mainView();
    return ov;
  }

  var api = {
    OUTFITS: OUTFITS,
    OUTFIT_KEYS: OUTFIT_KEYS,
    ACCS: ACCS,
    ACC_KEYS: ACC_KEYS,
    lookup: null,          // app sets: function(id) -> stored player {id, name, outfit, acc, style, fig}
    load: load,
    get: get,
    set: set,
    remove: remove,
    setTemp: setTemp,
    validSrc: validSrc,
    headKind: headKind,
    MAX_DATAURL: MAX_DATAURL,
    SEND_LIMIT: SEND_LIMIT,
    persistent: persistent,
    mode: function () { return mode; },
    why: function () { return whyMemory; },
    cleanMeta: cleanMeta,
    initialOf: initialOf,
    openEditor: openEditor,
    refresh: refreshDom,
    refreshAll: refreshAll,
    // watercolor + art layers
    setArt: setArt,
    art: function () { return { body: Object.assign({}, art.body), missing: Object.keys(art.missing), count: artCount() }; },
    bodyUrl: bodyUrl,
    // painted figurines
    STYLES: STYLES,
    STYLE_KEYS: STYLE_KEYS,
    FIG_OUTFITS: FIG_OUTFITS,
    BODIES: BODIES,
    BODY_KEYS: BODY_KEYS,
    FIGS_BY_STYLE: FIGS_BY_STYLE,
    COLOR_FIG: COLOR_FIG,
    validFig: validFig,
    validStyle: validStyle,
    metaFor: function (p) { return metaFor(p, true); },
    headGeom: headGeom,
    pickerHTML: pickerHTML,
    applyPick: applyPick,
    ART_BASE: ART_BASE,
    bodySvg: bodySvg,
    // cutter
    cutter: function () { return { state: cutState.state, engine: cutState.engine, err: cutState.err, off: cutOff() }; },
    loadCutter: loadCutter,
    autoCut: autoCut,
    flavor: FLAVOR
  };
  PD.avatar = api;
  PD.avatarHTML = avatarHTML;
})();
