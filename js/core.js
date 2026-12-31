/* Pass the Dumpling 传饺子 — game room core. Shared helpers copied from the one-phone core.js
   (esc, bi, shuffle, textOn, pastel, tileStyle, mascot, draw, sfx, css) plus the room registry PDR.
   Loads first. Plain browser JS, no modules. Also loads in node for tests. */
(function () {
  'use strict';

  var PD = window.PD = window.PD || {};
  PD.decks = PD.decks || {};
  PD.games = PD.games || [];
  PD.data = PD.data || {};
  PD.sound = PD.sound !== false;

  // ---------- small helpers ----------
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function bi(item, size) {
    item = item || {};
    if (typeof item === 'string') item = { en: item };
    var sz = size || 'm';
    return '<div class="bi bi-' + esc(sz) + '">' +
      '<div class="en">' + esc(item.en || '') + '</div>' +
      (item.zh ? '<div class="zh" lang="zh-Hans">' + esc(item.zh) + '</div>' : '') +
      (item.py ? '<div class="py">' + esc(item.py) + '</div>' : '') +
      '</div>';
  }

  function shuffle(arr) {
    var a = Array.prototype.slice.call(arr || []);
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // Readable text color on a given background color.
  function textOn(hex) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return '#fff';
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    // WCAG relative luminance: pick whichever of white / dark ink has more contrast.
    function lin(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    var L = 0.2126 * lin(parseInt(h.substr(0, 2), 16)) + 0.7152 * lin(parseInt(h.substr(2, 2), 16)) + 0.0722 * lin(parseInt(h.substr(4, 2), 16));
    var LINK = 0.0105; // #2a1410
    var cWhite = 1.05 / (L + 0.05), cInk = (L + 0.05) / (LINK + 0.05);
    return cInk > cWhite ? '#2a1410' : '#ffffff';
  }

  PD.esc = esc;
  PD.bi = bi;
  PD.shuffle = shuffle;
  PD.textOn = textOn;

  // Soft pastel version of a color (mixed with white) for tiles that carry dark ink text.
  function pastel(hex, t) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return '#fff1e8';
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var k = t == null ? 0.64 : t;
    var out = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.round(parseInt(h.substr(i * 2, 2), 16) * (1 - k) + 255 * k);
      out += ('0' + v.toString(16)).slice(-2);
    }
    return out;
  }
  // Inline style for a pastel tile: soft fill, its own color as the border, readable ink.
  function tileStyle(hex) {
    var bg = pastel(hex);
    var safe = /^#?[0-9a-f]{3,6}$/i.test(String(hex || '').trim()) ? String(hex).trim() : '#e23b2e';
    return 'background:' + bg + ';border-color:' + safe + ';color:' + textOn(bg);
  }
  PD.pastel = pastel;
  PD.tileStyle = tileStyle;

  // Dumpling mascot (original drawing). mood: 'happy' | 'excited' | 'celebrate'.
  function mascot(mood, cls) {
    mood = mood === 'excited' || mood === 'celebrate' ? mood : 'happy';
    var INK = '#2a1410', DOUGH = '#fffaf0', CHEEK = '#ffa9b8', RED = '#e23b2e', GOLD = '#f5b301';
    var labels = { happy: 'Smiling dumpling mascot', excited: 'Excited dumpling mascot', celebrate: 'Cheering dumpling mascot' };
    function star(x, y, r, fill) {
      var a = r * 0.32;
      return '<path d="M' + x + ' ' + (y - r) + ' L' + (x + a) + ' ' + (y - a) + ' L' + (x + r) + ' ' + y + ' L' + (x + a) + ' ' + (y + a) +
        ' L' + x + ' ' + (y + r) + ' L' + (x - a) + ' ' + (y + a) + ' L' + (x - r) + ' ' + y + ' L' + (x - a) + ' ' + (y - a) + ' Z" fill="' + fill +
        '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>';
    }
    function arm(d) {
      return '<path d="' + d + '" stroke="' + INK + '" stroke-width="15" fill="none" stroke-linecap="round"/>' +
        '<path d="' + d + '" stroke="' + DOUGH + '" stroke-width="7" fill="none" stroke-linecap="round"/>';
    }
    var arms, eyes, mouth, extra = '';
    if (mood === 'celebrate') {
      arms = arm('M40 116 Q24 96 22 72') + arm('M160 116 Q176 96 178 72');
      eyes = '<path d="M68 118 Q77 105 86 118" stroke="' + INK + '" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M114 118 Q123 105 132 118" stroke="' + INK + '" stroke-width="5.5" fill="none" stroke-linecap="round"/>';
      mouth = '<path d="M86 128 Q100 152 114 128 Z" fill="' + RED + '" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M93 138 Q100 134 107 138 Q103 145 100 145 Q97 145 93 138 Z" fill="#ff8a9a"/>';
      extra = '<circle cx="44" cy="34" r="6" fill="#c9f2e3" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<rect x="146" y="20" width="12" height="8" rx="2" transform="rotate(25 152 24)" fill="#ffd6e0" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<circle cx="186" cy="104" r="5" fill="#e6dcff" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<rect x="8" y="104" width="11" height="7" rx="2" transform="rotate(-20 13 107)" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="2.5"/>';
    } else if (mood === 'excited') {
      arms = arm('M30 132 Q16 128 12 116') + arm('M170 132 Q184 128 188 116');
      eyes = '<ellipse cx="77" cy="116" rx="8.5" ry="10" fill="' + INK + '"/><ellipse cx="123" cy="116" rx="8.5" ry="10" fill="' + INK + '"/>' +
        '<circle cx="80" cy="112" r="3.4" fill="#fff"/><circle cx="126" cy="112" r="3.4" fill="#fff"/>' +
        '<circle cx="74" cy="120" r="1.8" fill="#fff"/><circle cx="120" cy="120" r="1.8" fill="#fff"/>' +
        '<path d="M68 98 Q77 91 86 97 M114 97 Q123 91 132 98" stroke="' + INK + '" stroke-width="4" fill="none" stroke-linecap="round"/>';
      mouth = '<ellipse cx="100" cy="137" rx="8" ry="9" fill="' + RED + '" stroke="' + INK + '" stroke-width="4.5"/>';
      extra = '<path d="M16 84 l-9 -6 M14 96 h-10 M184 84 l9 -6 M186 96 h10" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>';
    } else {
      arms = '<ellipse cx="27" cy="136" rx="9" ry="7" transform="rotate(-25 27 136)" fill="' + DOUGH + '" stroke="' + INK + '" stroke-width="4.5"/>' +
        '<ellipse cx="173" cy="136" rx="9" ry="7" transform="rotate(25 173 136)" fill="' + DOUGH + '" stroke="' + INK + '" stroke-width="4.5"/>';
      eyes = '<ellipse cx="78" cy="117" rx="6.5" ry="8" fill="' + INK + '"/><ellipse cx="122" cy="117" rx="6.5" ry="8" fill="' + INK + '"/>' +
        '<circle cx="80.5" cy="113.5" r="2.6" fill="#fff"/><circle cx="124.5" cy="113.5" r="2.6" fill="#fff"/>';
      mouth = '<path d="M89 130 Q100 142 111 130" stroke="' + INK + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
    }
    return '<svg class="' + esc(cls || 'mascot') + ' m-' + mood + '" viewBox="0 0 200 180" role="img" aria-label="' + labels[mood] + '">' +
      '<ellipse cx="100" cy="170" rx="64" ry="8" fill="rgba(184,38,27,.16)"/>' +
      '<g class="m-anim">' + arms +
      '<path d="M22 122 Q26 96 44 90 Q46 70 66 72 Q72 52 92 58 Q100 40 108 58 Q128 52 134 72 Q154 70 156 90 Q174 96 178 122 Q180 160 100 162 Q20 160 22 122 Z" fill="' + DOUGH + '" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M66 74 Q70 82 69 90 M92 60 Q95 70 94 80 M108 60 Q105 70 106 80 M134 74 Q130 82 131 90" stroke="#e8cfa6" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M40 128 Q42 146 62 152" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>' +
      '<ellipse cx="60" cy="133" rx="11" ry="7" fill="' + CHEEK + '"/><ellipse cx="140" cy="133" rx="11" ry="7" fill="' + CHEEK + '"/>' +
      eyes + mouth + '</g>' +
      '<g class="m-spark">' + star(170, 46, 13, GOLD) + star(28, 58, 7, '#ffd6e0') + '</g>' + extra +
      '</svg>';
  }
  PD.mascot = mascot;

  // ---------- draw history (whole night, persisted by app) ----------
  PD.draws = PD.draws || {};
  PD.onDrawsChange = null; // app sets this to persist
  PD.setDrawHistory = function (obj) {
    PD.draws = (obj && typeof obj === 'object') ? obj : {};
    return PD.draws;
  };

  function itemKey(it) {
    if (it == null) return '';
    if (typeof it !== 'object') return String(it);
    if (it.id != null) return 'id:' + it.id;
    if (it.en != null) return String(it.en);
    if (it.title != null) return it.title + '|' + (it.artist || '');
    if (it.q && it.q.en != null) return 'q:' + it.q.en;
    if (it.zh != null) return String(it.zh);
    try { return JSON.stringify(it); } catch (e) { return String(it); }
  }

  function draw(list, key, n) {
    list = Array.prototype.slice.call(list || []);
    if (n == null) n = 1;
    n = Math.max(0, Math.floor(n));
    if (!list.length || !n) return [];
    key = String(key || 'default');
    var used = PD.draws[key];
    if (!Array.isArray(used)) used = PD.draws[key] = [];
    var usedSet = {};
    for (var i = 0; i < used.length; i++) usedSet[used[i]] = true;
    var avail = list.filter(function (it) { return !usedSet[itemKey(it)]; });
    var picked;
    if (avail.length >= n) {
      picked = shuffle(avail).slice(0, n);
    } else {
      // Exhausted: take what's left, then reset the key and fill from the rest.
      picked = shuffle(avail);
      var pickedSet = {};
      picked.forEach(function (it) { pickedSet[itemKey(it)] = true; });
      used = PD.draws[key] = [];
      var rest = shuffle(list.filter(function (it) { return !pickedSet[itemKey(it)]; }));
      picked = picked.concat(rest.slice(0, n - picked.length));
    }
    picked.forEach(function (it) {
      var k = itemKey(it);
      if (used.indexOf(k) < 0) used.push(k);
    });
    try { if (typeof PD.onDrawsChange === 'function') PD.onDrawsChange(PD.draws); } catch (e) { /* ignore */ }
    return picked;
  }
  PD.draw = draw;

  // ---------- sound (WebAudio, lazy) ----------
  var audio = null;
  function getAudio() {
    if (audio) return audio;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = new AC();
    } catch (e) { audio = null; }
    return audio;
  }
  function unlockAudio() {
    try {
      var a = getAudio();
      if (a && a.state === 'suspended' && a.resume) a.resume();
      if (a) {
        // tiny silent blip to unlock iOS
        var o = a.createOscillator(), g = a.createGain();
        g.gain.value = 0.0001; o.connect(g); g.connect(a.destination);
        o.start(); o.stop(a.currentTime + 0.01);
      }
    } catch (e) { /* ignore */ }
  }
  try {
    var unlockOnce = function () {
      unlockAudio();
      document.removeEventListener('pointerdown', unlockOnce, true);
      document.removeEventListener('touchend', unlockOnce, true);
      document.removeEventListener('keydown', unlockOnce, true);
    };
    document.addEventListener('pointerdown', unlockOnce, true);
    document.addEventListener('touchend', unlockOnce, true);
    document.addEventListener('keydown', unlockOnce, true);
  } catch (e) { /* ignore */ }

  var SOUNDS = {
    tap: [[660, 0.05, 'sine', 0.12]],
    tick: [[1000, 0.04, 'square', 0.05]],
    good: [[660, 0.09, 'triangle', 0.18], [880, 0.14, 'triangle', 0.18]],
    skip: [[300, 0.09, 'sawtooth', 0.07], [210, 0.14, 'sawtooth', 0.07]],
    end: [[880, 0.14, 'triangle', 0.16], [660, 0.14, 'triangle', 0.16], [440, 0.3, 'triangle', 0.16]],
    reveal: [[523, 0.09, 'triangle', 0.16], [659, 0.09, 'triangle', 0.16], [784, 0.09, 'triangle', 0.16], [1047, 0.3, 'triangle', 0.16]],
    drum: [[110, 0.06, 'square', 0.08], [120, 0.06, 'square', 0.08], [110, 0.06, 'square', 0.08], [130, 0.06, 'square', 0.08]]
  };
  function sfx(name) {
    if (!PD.sound) return;
    try {
      var a = getAudio();
      if (!a) return;
      if (a.state === 'suspended' && a.resume) { try { a.resume(); } catch (e) { /* ignore */ } }
      var seq = SOUNDS[name] || SOUNDS.tap;
      var t = a.currentTime + 0.01;
      seq.forEach(function (n) {
        var o = a.createOscillator(), g = a.createGain();
        o.type = n[2]; o.frequency.setValueAtTime(n[0], t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(n[3], t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1]);
        o.connect(g); g.connect(a.destination);
        o.start(t); o.stop(t + n[1] + 0.02);
        t += n[1] * 0.9;
      });
    } catch (e) { /* ignore */ }
  }
  PD.sfx = sfx;

  // ---------- css injection ----------
  var injected = {};
  function css(id, text) {
    try {
      id = String(id || 'x');
      if (injected[id] || document.querySelector('style[data-pd="' + id.replace(/"/g, '') + '"]')) { injected[id] = true; return; }
      var s = document.createElement('style');
      s.setAttribute('data-pd', id);
      s.textContent = String(text || '');
      document.head.appendChild(s);
      injected[id] = true;
    } catch (e) { /* ignore */ }
  }
  PD.css = css;

  // ---------- room registry ----------
  // Room games register here (see ROOM-CONTRACT.md). PD.data / PD.decks / PD.rules come from data/*.js.
  var PDR = window.PDR = window.PDR || {};
  PDR.games = PDR.games || [];
  PDR.registerGame = function (def) {
    if (!def || !def.id || typeof def.start !== 'function' || typeof def.hostView !== 'function' ||
        typeof def.phoneView !== 'function' || typeof def.renderHost !== 'function' || typeof def.renderPhone !== 'function') {
      try { console.warn('PDR.registerGame: missing id/start/hostView/phoneView/renderHost/renderPhone', def && def.id); } catch (e) { /* ignore */ }
      return;
    }
    def.name = def.name || { en: def.id };
    def.blurb = def.blurb || { en: '' };
    def.color = def.color || '#e23b2e';
    def.minPlayers = def.minPlayers || 3;
    if (def.css) css('rg-' + def.id, def.css);
    for (var i = 0; i < PDR.games.length; i++) if (PDR.games[i].id === def.id) { PDR.games[i] = def; return; }
    PDR.games.push(def);
  };
  PDR.getGame = function (id) {
    for (var i = 0; i < PDR.games.length; i++) if (PDR.games[i].id === id) return PDR.games[i];
    return null;
  };
  PDR.allDecks = function () {
    var out = [];
    Object.keys(PD.decks || {}).forEach(function (k) {
      var d = PD.decks[k];
      if (d && Array.isArray(d.words) && d.words.length) { if (!d.id) d.id = k; out.push(d); }
    });
    return out;
  };
})();
