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

  // ---------- one language at a time: English or 中文 (Simplified Chinese) ----------
  // PD.lang is 'en' or 'zh'. Every screen shows that one language only (no pinyin). The choice is saved
  // per device (PD.LANG_KEY) and defaults to 中文 when the browser language starts with "zh".
  // PD.L(en, zh) picks the side for the current language (falls back to the other side when one is empty),
  // PD.t({en, zh}) does the same for a data item, PD.withLang(lang, fn) renders with another language.
  var LANG_KEY = 'ptd-room-lang-v1';
  var curLang = 'en';
  var langFns = [];
  function normLang(l) { return /^zh/i.test(String(l || '')) ? 'zh' : 'en'; }
  function detectLang() {
    try { var s = root0().localStorage && root0().localStorage.getItem(LANG_KEY); if (s === 'en' || s === 'zh') return s; } catch (e) { /* private mode */ }
    try {
      var nav = root0().navigator;
      var l = nav ? ((nav.languages && nav.languages[0]) || nav.language || '') : '';
      return normLang(l);
    } catch (e) { return 'en'; }
  }
  function root0() { return typeof window !== 'undefined' ? window : globalThis; }
  function markDoc() {
    try { if (root0().document && root0().document.documentElement) root0().document.documentElement.setAttribute('lang', curLang === 'zh' ? 'zh-Hans' : 'en'); } catch (e) { /* ignore */ }
  }
  function L(en, zh) {
    var hasEn = en != null && en !== '', hasZh = zh != null && zh !== '';
    if (curLang === 'zh') return hasZh ? zh : (hasEn ? en : '');
    return hasEn ? en : (hasZh ? zh : '');
  }
  function t(item) {
    if (item == null) return '';
    if (typeof item !== 'object') return String(item);
    return L(item.en, item.zh);
  }
  Object.defineProperty(PD, 'lang', { get: function () { return curLang; }, configurable: true });
  PD.LANG_KEY = LANG_KEY;
  PD.L = L;
  PD.t = t;
  PD.isZh = function () { return curLang === 'zh'; };
  PD.setLang = function (l, o) {
    l = normLang(l);
    var changed = l !== curLang;
    curLang = l;
    if (!(o && o.save === false)) { try { if (root0().localStorage) root0().localStorage.setItem(LANG_KEY, l); } catch (e) { /* ignore */ } }
    markDoc();
    if (changed && !(o && o.quiet)) langFns.slice().forEach(function (fn) { try { fn(l); } catch (e) { /* ignore */ } });
    return l;
  };
  PD.onLang = function (fn) { if (typeof fn === 'function') langFns.push(fn); };
  PD.withLang = function (l, fn) {
    var keep = curLang;
    curLang = l ? normLang(l) : keep;
    try { return fn(); } finally { curLang = keep; }
  };
  // Small "EN | 中文" pill. A click anywhere on [data-lang] switches (one capturing listener below).
  PD.langPill = function (cls) {
    return '<div class="lang-pill' + (cls ? ' ' + cls : '') + '" role="group" aria-label="' + L('Language', '语言') + '">' +
      '<button type="button" data-lang="en" lang="en" aria-pressed="' + (curLang === 'en') + '"' + (curLang === 'en' ? ' class="on"' : '') + '>EN</button>' +
      '<button type="button" data-lang="zh" lang="zh-Hans" aria-pressed="' + (curLang === 'zh') + '"' + (curLang === 'zh' ? ' class="on"' : '') + '>中文</button></div>';
  };
  curLang = detectLang();
  markDoc();
  try {
    if (root0().document && root0().document.addEventListener) {
      root0().document.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-lang]') : null;
        if (!b || b.tagName !== 'BUTTON') return;
        ev.preventDefault();
        ev.stopPropagation();
        PD.setLang(b.getAttribute('data-lang'));
      }, true);
    }
  } catch (e) { /* ignore */ }

  // One-language block for a data item ({en, zh, py}); pinyin is never shown.
  function bi(item, size) {
    item = item || {};
    if (typeof item === 'string') item = { en: item };
    var sz = size || 'm';
    var zh = curLang === 'zh' && item.zh;
    var txt = t(item);
    return '<div class="bi bi-' + esc(sz) + '">' +
      '<div class="en"' + (zh || (!item.en && item.zh) ? ' lang="zh-Hans"' : '') + '>' + esc(txt) + '</div>' +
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

  // Dumpling mascot: hand-painted watercolor poses (art/mascot-<pose>.png, Jade Garden kit).
  // mood: 'happy' | 'excited' | 'thinking' | 'shh' | 'sleepy' | 'cheering' | 'crowned' ('celebrate' = 'cheering').
  // Decoration only; alt text in this screen's language. Sizes come from the class (mascot, mascot sm, mascot xs), never the file.
  var MASCOT = {
    happy: { en: 'Happy dumpling mascot', zh: '开心的饺子' },
    excited: { en: 'Excited dumpling mascot', zh: '兴奋的饺子' },
    thinking: { en: 'Thinking dumpling mascot', zh: '思考中的饺子' },
    shh: { en: 'Dumpling mascot saying shh, keep it secret', zh: '嘘，保密的饺子' },
    sleepy: { en: 'Sleepy dumpling mascot', zh: '困了的饺子' },
    cheering: { en: 'Cheering dumpling mascot', zh: '欢呼的饺子' },
    crowned: { en: 'Dumpling mascot wearing a crown', zh: '戴皇冠的饺子王' }
  };
  function mascot(mood, cls) {
    if (mood === 'celebrate') mood = 'cheering';
    if (!MASCOT[mood]) mood = 'happy';
    return '<img class="' + esc(cls || 'mascot') + ' m-' + mood + '" src="art/mascot-' + mood + '.png" alt="' + esc(PD.t(MASCOT[mood])) + '" draggable="false" decoding="async">';
  }
  PD.mascot = mascot;
  PD.MASCOT_POSES = Object.keys(MASCOT);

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
