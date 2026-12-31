/* Hum that song 猜歌名 — game room version.
   The leader (the hummer) picks a music era on their phone. 3 songs × 40 s. Only the leader's phone shows the
   song (title, artist, year); the host screen shows "Song 1 of 3", the timer and the hummer's avatar, never the
   title. Other phones: "Listen to NAME and shout the title!" plus a Buzz button that lights their avatar on the
   host in buzz order, so the leader can tell who said it first.
   Scoring per song: guesser +2 (+1 after Hint), hummer +1, singer bonus +1 to the guesser (only before a Hint).
   Got it opens a picker on the leader's phone (buzzers first) with Nobody, which resumes the timer. Oops undoes
   the last outcome of the current song, so a mis-tap never forces points. Hint and Swap once per song.
   Each song's title, artist and year show on the host (and every phone) right after that song ends ("It was…"),
   never before; the summary recaps all 3. Never any lyrics. */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  if (!PDR || !PDR.registerGame) return;
  var ID = 'hum';
  var SONGS = 3, HUM_SECS = 40;
  var ERA_MS = 30000, COVER_MS = 15000, WHO_MS = 30000, SINGER_MS = 15000, BETWEEN_MS = 7000,
    REV_FIRST_MS = 1400, REV_MS = 1300, DONE_MS = 25000, GUARD_MS = 400, MIN_RESUME_MS = 5000;
  var ERAS = [
    { id: 'hits2000s', name: { en: '2000s pop', zh: '2000年代流行', py: 'liǎng qiān niándài liúxíng' }, color: '#d9620b' },
    { id: 'hits2010s', name: { en: '2010s pop', zh: '2010年代流行', py: 'èr líng yī líng niándài liúxíng' }, color: '#e23b2e' },
    { id: 'mandopop', name: { en: 'Mandopop and Cantopop', zh: '华语流行', py: 'huáyǔ liúxíng' }, color: '#12a47a' },
    { id: 'throwbacks', name: { en: 'Throwbacks: Michael Jackson and more', zh: '怀旧金曲', py: 'huáijiù jīnqǔ' }, color: '#2b6fd6' },
    { id: 'mix', name: { en: 'Mix', zh: '大杂烩', py: 'dà zá huì' }, color: '#8a3ffc' }
  ];
  var ALIAS = { '2000s': 'hits2000s', '2010s': 'hits2010s' };
  var MIX_FAV = 'hits2000s', MIX_FAV_SHARE = 0.5;
  var FALLBACK = [
    { title: 'Hey Ya!', artist: 'OutKast', year: 2003, era: 'hits2000s' },
    { title: 'Firework', artist: 'Katy Perry', year: 2010, era: 'hits2010s' },
    { title: 'Simple Love', artist: 'Jay Chou', year: 2001, era: 'mandopop', titleZh: '简单爱', titlePy: 'Jiǎndān ài', artistZh: '周杰伦' }
  ];

  // The room rules card lives in data/room-rules.js. Guard: if that file didn't load, a minimal room entry keeps the
  // card from falling back to the one-phone "pass the phone" wording.
  if (PD) {
    PD.roomRules = PD.roomRules || {};
    if (!PD.roomRules.hum) PD.roomRules.hum = {
      steps: [{ en: 'Only the leader\'s phone shows the song. Hum it, no words. Everyone else shouts the title and taps Buzz.', zh: '只有主持人的手机显示歌名。只哼不唱。其他人大声说歌名并点“抢答”。' }],
      short: [{ en: 'Pick an era. Only your phone shows the song: hum it, no words.', zh: '选年代。只有你的手机显示歌名：只哼不唱。' }],
      role: { leader: { en: 'You hum!', zh: '你来哼歌！' }, others: { en: 'Shout the title and tap Buzz.', zh: '大声说歌名，点“抢答”。' } }
    };
  }

  function eraOf(s) { return ALIAS[s.era] || s.era; }
  function eraInfo(id) { for (var i = 0; i < ERAS.length; i++) if (ERAS[i].id === id) return ERAS[i]; return ERAS[ERAS.length - 1]; }
  function key(s) { return s.title + '|' + s.artist; }
  function clean(s) {
    var o = { title: String(s.title || ''), artist: String(s.artist || ''), year: s.year || '', era: eraOf(s) || '' };
    if (s.titleZh) { o.titleZh = String(s.titleZh); o.titlePy = String(s.titlePy || ''); }
    if (s.artistZh) o.artistZh = String(s.artistZh);
    return o;
  }
  function allSongs(api) {
    var l = api.data && Array.isArray(api.data.songs) ? api.data.songs.filter(function (s) { return s && s.title && s.artist; }) : [];
    return l.length ? l : FALLBACK;
  }
  function poolFor(api, era) {
    var all = allSongs(api);
    if (era === 'mix') return all;
    var p = all.filter(function (s) { return eraOf(s) === era; });
    return p.length ? p : all;
  }
  function shuffle(a) {
    a = a.slice();
    for (var j = a.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), t = a[j]; a[j] = a[r]; a[r] = t; }
    return a;
  }
  // Mix: each slot picks an era (about half 2000s pop, the rest spread over the others), distinct songs.
  function drawMix(api) {
    var list = allSongs(api), groups = {}, order = [];
    list.forEach(function (s) { var id = eraOf(s); if (!groups[id]) { groups[id] = []; order.push(id); } groups[id].push(s); });
    var others = order.filter(function (id) { return id !== MIX_FAV; });
    var counts = {};
    for (var k = 0; k < SONGS; k++) {
      var id = (groups[MIX_FAV] && (!others.length || Math.random() < MIX_FAV_SHARE)) ? MIX_FAV : others[Math.floor(Math.random() * others.length)];
      counts[id] = (counts[id] || 0) + 1;
    }
    var out = [], seen = {};
    function add(s) { if (seen[key(s)]) return; seen[key(s)] = true; out.push(s); }
    Object.keys(counts).forEach(function (id) { (api.draw(groups[id], 'songs:' + id, counts[id]) || []).forEach(add); });
    if (out.length < SONGS) {
      var rest = list.filter(function (s) { return !seen[key(s)]; });
      (api.draw(rest, 'songs:mix', SONGS - out.length) || []).forEach(add);
    }
    return shuffle(out).slice(0, SONGS);
  }
  function swapCandidates(api) {
    var g = api.g;
    return poolFor(api, g.era).filter(function (s) { return !g.used[key(s)]; });
  }
  function drawSwap(api, song) {
    var g = api.g, cands = swapCandidates(api);
    if (!cands.length) return null;
    var same = g.era === 'mix' ? cands.filter(function (s) { return eraOf(s) === song.era; }) : cands;
    var k = g.era === 'mix' ? 'songs:' + song.era : 'songs:' + g.era;
    var pick = (api.draw(same.length ? same : cands, same.length ? k : 'songs:mix', 1) || [])[0];
    if (!pick) return null;
    pick = clean(pick);
    g.used[key(pick)] = true;
    return pick;
  }

  function setStep(api, step) { api.g.step = step; api.g.guardAt = api.now(); }
  function cur(g) { return g.songs[g.i]; }
  function slot(g) { return g.slots[g.i]; }
  function validOther(api, pid) { return api.others.some(function (p) { return p.id === pid; }); }

  function chooseEra(api, id) {
    var g = api.g;
    if (g.step !== 'era') return;
    if (!ERAS.some(function (e) { return e.id === id; })) id = 'mix';
    api.clearTimer('era');
    g.era = id;
    var picked = id === 'mix' ? drawMix(api) : api.draw(poolFor(api, id), 'songs:' + id, SONGS);
    g.songs = (picked && picked.length ? picked : FALLBACK).slice(0, SONGS).map(clean);
    g.used = {};
    g.songs.forEach(function (s) { g.used[key(s)] = true; });
    g.slots = g.songs.map(function () { return { swapped: false, hint: false, buzz: [], res: null }; });
    g.i = 0;
    toCover(api);
    api.sfx('tap');
  }
  function toCover(api) {
    setStep(api, 'cover');
    api.setTimer('cover', COVER_MS);
  }
  function startHum(api, ms) {
    var g = api.g;
    api.clearTimer('cover'); api.clearTimer('who'); api.clearTimer('between');
    setStep(api, 'hum');
    api.setTimer('hum', ms != null ? ms : api.secs(HUM_SECS) * 1000);
    if (ms == null) api.sfx('good');
    g.seq = (g.seq || 0) + 1;
  }
  function remaining(api) {
    var end = api.timerEnd('hum');
    return end ? Math.max(0, end - api.now()) : 0;
  }
  function openPicker(api, resumeMs) {
    var g = api.g;
    api.clearTimer('hum'); api.clearTimer('between'); api.clearTimer('singer');
    g.resumeMs = resumeMs;
    setStep(api, 'who');
    api.setTimer('who', WHO_MS);
  }
  // Nobody after Got it: back to humming with the time that was left (or back to "missed" at the buzzer).
  function nobody(api) {
    var g = api.g, s = slot(g);
    api.clearTimer('who');
    if (g.resumeMs > 0 && !s.revealed) { startHum(api, Math.max(MIN_RESUME_MS, g.resumeMs)); return; }
    s.res = { kind: 'miss', pts: {} };
    toBetween(api);
  }
  function award(api, s, pid, n) { api.award(pid, n); s.res.pts[pid] = (s.res.pts[pid] || 0) + n; }
  function gotBy(api, who) {
    var g = api.g, s = slot(g);
    api.clearTimer('who');
    s.res = { kind: 'got', by: who, hint: !!s.hint, singer: false, pts: {}, resumeMs: g.resumeMs };
    award(api, s, who, s.hint ? 1 : 2);
    award(api, s, api.leader.id, 1);
    api.sfx('good');
    if (s.hint) { toBetween(api); return; }
    setStep(api, 'singer');
    api.setTimer('singer', SINGER_MS);
  }
  function singer(api, yes) {
    var g = api.g, s = slot(g);
    if (g.step !== 'singer' || !s.res || s.res.kind !== 'got') return;
    api.clearTimer('singer');
    if (yes) { s.res.singer = true; award(api, s, s.res.by, 1); api.sfx('good'); }
    toBetween(api);
  }
  function toBetween(api) {
    setStep(api, 'between');
    slot(api.g).revealed = true; // the title is now on the big screen, so this song can't go back to humming
    api.setTimer('between', BETWEEN_MS);
  }
  function undo(api) {
    var g = api.g, s = slot(g);
    if (!s || !s.res || (g.step !== 'singer' && g.step !== 'between')) return;
    var r = s.res;
    if (r.kind === 'miss') return;
    if (r.kind === 'skip' && s.revealed) return; // the title is already out: no going back to humming
    Object.keys(r.pts).forEach(function (pid) { if (r.pts[pid]) api.award(pid, -r.pts[pid]); });
    api.clearTimer('singer'); api.clearTimer('between');
    s.res = null;
    api.sfx('skip');
    if (r.kind === 'got') { openPicker(api, s.revealed ? 0 : r.resumeMs); return; } // fix the name; no resume once revealed
    if (r.kind === 'skip') startHum(api, Math.max(MIN_RESUME_MS, r.resumeMs || 0));
  }
  function nextSong(api) {
    var g = api.g;
    api.clearTimer('between');
    if (g.i + 1 < g.songs.length) { g.i++; toCover(api); api.sfx('tap'); return; }
    setStep(api, 'summary');
    g.shown = 0;
    api.setTimer('rev', REV_FIRST_MS);
    api.sfx('drum');
  }
  function swap(api) {
    var g = api.g, s = slot(g);
    if (s.swapped || (g.step !== 'cover' && g.step !== 'hum')) return;
    var n = drawSwap(api, cur(g));
    if (!n) { s.noSwap = true; return; }
    g.songs[g.i] = n;
    s.swapped = true; s.hint = false; s.buzz = [];
    api.clearTimer('hum');
    toCover(api);
    api.sfx('tap');
  }

  function songLabel(s) {
    return '"' + s.title + '" (' + s.artist + ')';
  }
  function songLabelZh(s) {
    return '“' + (s.titleZh || s.title) + '”（' + (s.artistZh || s.artist) + '）';
  }
  function finish(api) {
    var g = api.g;
    if (g.finished) return;
    g.finished = true;
    var named = 0;
    var lines = (g.songs || []).map(function (song, i) {
      var r = g.slots[i].res || { kind: 'miss' };
      if (r.kind === 'got') {
        named++;
        var nm = api.name(r.by);
        return { text: { en: nm + ' named ' + songLabel(song) + (r.hint ? ' (with hint)' : '') + (r.singer ? ' + the singer' : ''),
          zh: nm + '猜出了' + songLabelZh(song) + (r.hint ? '（用了提示）' : '') + (r.singer ? '，还说出了歌手' : '') },
          pts: '+' + r.pts[r.by] + ' ' + nm + ', +1 ' + api.leader.name };
      }
      return { text: { en: songLabel(song) + ': ' + (r.kind === 'skip' ? 'skipped' : 'missed'), zh: songLabelZh(song) + '：' + (r.kind === 'skip' ? '跳过' : '没猜出来') }, pts: '' };
    });
    if (!lines.length) lines.push({ text: { en: 'No songs this time.', zh: '这次没有歌。' } });
    api.finish({ title: named === SONGS ? { en: 'All 3 songs named!', zh: '3首歌全猜对了！' } : { en: named + ' of ' + SONGS + ' songs named', zh: SONGS + '首歌猜对了' + named + '首' }, lines: lines });
  }

  // ---------- public summary rows (titles revealed) ----------
  function summaryRows(g, upto) {
    return g.songs.slice(0, upto).map(function (song, i) {
      var r = g.slots[i].res || { kind: 'miss' };
      return { song: song, kind: r.kind, by: r.by || null, hint: !!r.hint, singer: !!r.singer };
    });
  }
  function outcome(r) {
    if (!r) return null;
    return { kind: r.kind, by: r.by || null, hint: !!r.hint, singer: !!r.singer, pts: r.by ? r.pts[r.by] : 0 };
  }

  PDR.registerGame({
    id: ID,
    name: { en: 'Hum that song', zh: '猜歌名', py: 'cāi gē míng' },
    blurb: { en: 'Hum the song, no words. Everyone shouts the title and buzzes on their phone.', zh: '只哼不唱，大家猜歌名，用手机抢答。' },
    color: '#ff7a1a',
    minPlayers: 3,

    start: function (api) {
      var g = api.g;
      g.step = 'era';
      g.guardAt = api.now();
      api.setTimer('era', ERA_MS);
    },

    act: function (api, pid, a, v) {
      var g = api.g;
      v = String(v == null ? '' : v);
      if (g.finished) return;
      // Everyone else: buzz once per song while the hummer hums.
      if (a === 'buzz') {
        if (pid === api.leader.id || !api.inGame(pid) || g.step !== 'hum') return;
        var s0 = slot(g);
        if (s0.buzz.indexOf(pid) >= 0) return;
        s0.buzz.push(pid);
        api.sfx('tap');
        return;
      }
      if (pid !== api.leader.id) return;
      var t = api.now();
      if (g.guardAt && t - g.guardAt < GUARD_MS) return; // double tap / tap landing on the next screen
      var before = g.step + ':' + (g.i || 0);
      var s = g.slots ? slot(g) : null;
      if (a === 'era') chooseEra(api, v);
      else if (a === 'start' && g.step === 'cover') startHum(api);
      else if (a === 'got' && g.step === 'hum') openPicker(api, remaining(api));
      else if (a === 'late' && g.step === 'between' && s.res && s.res.kind === 'miss') { s.res = null; openPicker(api, 0); }
      else if (a === 'hint' && g.step === 'hum' && !s.hint) { s.hint = true; api.sfx('reveal'); }
      else if (a === 'swap') swap(api);
      else if (a === 'skip' && g.step === 'hum') {
        var rm = remaining(api);
        api.clearTimer('hum');
        s.res = { kind: 'skip', pts: {}, resumeMs: rm, hint: !!s.hint };
        api.sfx('skip');
        toBetween(api);
      }
      else if (a === 'who' && g.step === 'who') {
        if (v === 'none') nobody(api);
        else if (validOther(api, v)) gotBy(api, v);
      }
      else if (a === 'singer') singer(api, v === 'yes');
      else if (a === 'oops') undo(api);
      else if (a === 'next' && g.step === 'between') nextSong(api);
      else if (a === 'done' && g.step === 'summary') finish(api);
      if (!g.finished && g.step + ':' + (g.i || 0) === before && a !== 'hint') return;
      g.guardAt = t;
    },

    onTimer: function (api, name) {
      var g = api.g;
      if (g.finished) return;
      if (name === 'era' && g.step === 'era') return chooseEra(api, 'mix');
      if (name === 'cover' && g.step === 'cover') return startHum(api);
      if (name === 'hum' && g.step === 'hum') {
        slot(g).res = { kind: 'miss', pts: {} };
        api.sfx('end');
        return toBetween(api);
      }
      if (name === 'who' && g.step === 'who') return nobody(api);
      if (name === 'singer' && g.step === 'singer') return singer(api, false);
      if (name === 'between' && g.step === 'between') return nextSong(api);
      if (name === 'rev' && g.step === 'summary') {
        g.shown++;
        if (g.shown < g.songs.length) { api.setTimer('rev', REV_MS); api.sfx('reveal'); }
        else { api.setTimer('done', DONE_MS); api.sfx('good'); }
        return;
      }
      if (name === 'done' && g.step === 'summary') return finish(api);
    },

    // Public (the big screen). A song's title, artist and year only once that song is over ('between').
    hostView: function (api) {
      var g = api.g;
      var v = { step: g.step, n: SONGS, hummer: api.leader.id };
      if (g.step === 'era') { v.endAt = api.timerEnd('era'); return v; }
      v.era = { id: g.era, name: eraInfo(g.era).name };
      v.i = g.i;
      v.done = g.slots.map(function (s) { return s.res ? s.res.kind : null; });
      if (g.step === 'summary') {
        v.rows = summaryRows(g, g.shown);
        v.allShown = g.shown >= g.songs.length;
        if (v.allShown) v.endAt = api.timerEnd('done');
        return v;
      }
      var s = slot(g);
      v.hint = !!s.hint;
      v.swapped = !!s.swapped;
      v.buzz = s.buzz.slice();
      v.others = api.others.map(function (p) { return p.id; });
      v.active = api.activeIds();
      if (g.step === 'cover') v.endAt = api.timerEnd('cover');
      if (g.step === 'hum') { v.endAt = api.timerEnd('hum'); v.seq = g.seq || 0; }
      if (g.step === 'who') v.endAt = api.timerEnd('who');
      if (g.step === 'singer' || g.step === 'between') v.res = outcome(s.res);
      if (g.step === 'between') { v.endAt = api.timerEnd('between'); v.last = g.i + 1 >= g.songs.length; if (s.revealed) v.song = clean(cur(g)); }
      return v;
    },

    // Private. Only the leader's phone ever gets the current song before the summary.
    phoneView: function (api, pid) {
      var g = api.g, isL = pid === api.leader.id;
      var v = { step: g.step, leader: isL, leaderName: api.leader.name, n: SONGS };
      if (g.step === 'era') {
        v.endAt = api.timerEnd('era');
        if (isL) { v.eras = ERAS.map(function (e) { return { id: e.id, name: e.name, color: e.color }; }); v.buzz = 'era'; }
        return v;
      }
      v.i = g.i;
      v.era = { id: g.era, name: eraInfo(g.era).name };
      if (g.step === 'summary') {
        v.rows = summaryRows(g, g.shown);
        v.allShown = g.shown >= g.songs.length;
        var pts = api.points();
        v.myPts = pts[pid] || 0;
        return v;
      }
      var s = slot(g);
      v.hint = !!s.hint;
      if (g.step === 'cover') v.endAt = api.timerEnd('cover');
      if (g.step === 'hum') v.endAt = api.timerEnd('hum');
      if (g.step === 'who') v.endAt = api.timerEnd('who');
      if (g.step === 'between') { v.endAt = api.timerEnd('between'); v.last = g.i + 1 >= g.songs.length; if (s.revealed) v.song = clean(cur(g)); }
      if (g.step === 'singer' || g.step === 'between') v.res = outcome(s.res);
      if (isL) {
        v.song = cur(g);
        v.canSwap = !s.swapped && !s.noSwap && (g.step === 'cover' || g.step === 'hum') && swapCandidates(api).length > 0;
        if (g.step === 'cover') v.buzz = 'cover' + g.i + (s.swapped ? 's' : '');
        if (g.step === 'who') {
          var rest = api.others.map(function (p) { return p.id; }).filter(function (id) { return s.buzz.indexOf(id) < 0; });
          v.buzzers = s.buzz.slice();
          v.rest = rest;
          v.resume = g.resumeMs > 0 && !s.revealed;
          v.buzz = 'who' + g.i + ':' + (g.seq || 0);
        }
        if (g.step === 'singer' || g.step === 'between') v.canUndo = !!s.res && s.res.kind !== 'miss' && !(s.res.kind === 'skip' && s.revealed);
        if (g.step === 'between') v.canLate = !!s.res && s.res.kind === 'miss';
      } else {
        if (g.step === 'hum') {
          var pos = s.buzz.indexOf(pid);
          v.myBuzz = pos >= 0 ? pos + 1 : 0;
        }
      }
      return v;
    },

    renderHost: function (v, R) {
      var h = '<div class="rg-hum host-game">';
      var L = R.esc(R.leaderName());
      function dots() {
        return '<div class="hm-dots">' + v.done.map(function (k, i) {
          return '<span class="hm-dot' + (i === v.i ? ' on' : '') + (k ? ' ' + k : '') + '">' + (k === 'got' ? '✓' : k ? '–' : i + 1) + '</span>';
        }).join('') + '</div>';
      }
      function buzzRow() {
        var order = v.buzz.concat(v.others.filter(function (id) { return v.buzz.indexOf(id) < 0; }));
        return '<div class="av-row hm-buzz">' + order.map(function (id) {
          var n = v.buzz.indexOf(id) + 1;
          return '<div class="av-tick' + (n ? ' done' : '') + (v.active.indexOf(id) < 0 ? ' off' : '') + (n === 1 ? ' first' : '') + '">' + R.av(id, 'm', { bob: n === 1 }) +
            '<span class="av-n">' + R.esc(R.name(id)) + '</span><span class="tick">' + (n || '') + '</span></div>';
        }).join('') + '</div>';
      }
      if (v.step === 'era') {
        h += '<div class="hm-hummer">' + R.av(v.hummer, 'l', { bob: true }) + '</div>' +
          R.cue('🎵', L + ' is picking a music era', L + '在选年代', 'hg-big') + '<div class="hg-line muted">' + R.timer(v.endAt) + '</div>';
        return h + '</div>';
      }
      if (v.step === 'summary') {
        h += R.cue('🎵', 'The songs were…', '歌名揭晓', 'hg-big') + '<ol class="list hm-list">' + v.rows.map(function (r, i) {
          return '<li class="hm-row ' + r.kind + (i === v.rows.length - 1 && !v.allShown ? ' pop' : '') + '"><div class="hm-song">' + songHTML(r.song, R) + '</div>' +
            '<div class="hm-who">' + whoHTML(r, R) + '</div></li>';
        }).join('') + '</ol>' +
          (v.allShown ? '<div class="hg-line muted">🏆 ⏱️ ' + R.timer(v.endAt) + '</div>' : '<div class="hg-line" aria-label="' + PD.L('Drumroll: ' + (v.n - v.rows.length) + ' to go', '还剩' + (v.n - v.rows.length) + '首') + '">🥁 ' + (v.n - v.rows.length) + '</div>');
        return h + '</div>';
      }
      h += '<div class="hm-top"><span class="hm-era">' + PDR.zhSpan(R.esc(PD.t(v.era.name))) + '</span>' + dots() + '</div>' +
        '<div class="hm-songno"><span aria-hidden="true">🎵</span> ' + PD.L('Song ' + (v.i + 1) + ' of ' + v.n, '第' + (v.i + 1) + '首，共' + v.n + '首') + '</div>';
      if (v.step === 'cover') {
        h += '<div class="hm-hummer">' + R.av(v.hummer, 'xl', { bob: true }) + '</div>' +
          R.cue('🎤', L + ', get ready to hum!', L + '，准备哼歌！', 'hg-big') +
          R.cue('🙊', 'Hum, no words', '只哼不唱', 'hg-line') +
          ('<div class="hg-line muted" aria-label="' + PD.L('Everyone else: shout the title and tap Buzz on your phone. Starts in', '其他人：大声说歌名，在手机上点抢答。马上开始') + '">🔔 ' + PD.L('Buzz', '抢答') + ' · ⏱️ ') + R.timer(v.endAt) + '</div>';
      } else if (v.step === 'hum') {
        h += '<div class="hm-play"><div class="hm-hummer">' + R.av(v.hummer, 'xl', { bob: true }) + '</div>' +
          '<div class="hm-timer">' + R.timer(v.endAt, { big: true, tick: true }) + '</div></div>' +
          R.cue('👂', 'Shout the title!', '大声说出歌名', 'hg-big') +
          R.cue('🙊', 'Hum, no words', '只哼不唱', 'hg-line') +
          (v.hint ? '<div class="hm-hint pop">💡 ' + PD.L(L + ' may say the singer', L + '可以说歌手名字') + '</div>' : '') +
          buzzRow();
      } else if (v.step === 'who') {
        h += '<div class="hm-hummer">' + R.av(v.hummer, 'l') + '</div>' + R.cue('🙋', 'Who said it first?', '谁先说的？', 'hg-big') + buzzRow();
      } else if (v.step === 'singer' && v.res) {
        h += '<div class="hm-win pop">' + R.av(v.res.by, 'xl', { bob: true }) + '<div class="hg-big">🎉 ' + PD.L(R.esc(R.name(v.res.by)) + ' got it! +' + v.res.pts, R.esc(R.name(v.res.by)) + '猜对了！+' + v.res.pts) + '</div></div>' +
          R.cue('🎤', 'Singer too?', '也说出了歌手吗？', 'hg-line');
      } else if (v.step === 'between' && v.res) {
        var r = v.res;
        if (r.kind === 'got') h += '<div class="hm-win pop">' + R.av(r.by, 'l', { crown: true }) + '<div class="hg-big">✓ ' + R.esc(R.name(r.by)) + ' +' + r.pts + ' 🎉</div>' +
          '<div class="hg-line">' + (r.hint ? '💡 ' + PD.L('hint', '提示') : r.singer ? '🎵 + 🎤 ' + PD.L('title + singer', '歌名 + 歌手') : '🎵 ' + PD.L('title', '歌名')) + ' · 🎤 ' + L + ' +1</div></div>';
        else if (r.kind === 'skip') h += ('<div class="hg-big">⏭ ' + PD.L('Skipped', '跳过') + '</div>');
        else h += ('<div class="hg-big" aria-label="' + PD.L('Time\'s up! Nobody got it', '时间到！没人猜出来') + '">⏰ ' + PD.L('Time\'s up!', '时间到') + '</div>');
        if (v.song) h += ('<div class="card hm-reveal pop"><div class="hg-line muted">' + PD.L('It was…', '这首歌是') + '</div>') + songHTML(v.song, R) + '</div>';
        h +=
          '<div class="hg-line" aria-label="' + (v.last ? PD.L('Next: the big reveal', '下一步：揭晓') : PD.L('Next: song ' + (v.i + 2) + ' of ' + v.n, '下一首：第' + (v.i + 2) + '首，共' + v.n + '首')) + '">➡️ 🎵 ' + (v.last ? '🥁' : (v.i + 2) + ' / ' + v.n) + ' · ⏱️ ' + R.timer(v.endAt) + '</div>';
      }
      return h + '</div>';
    },

    renderPhone: function (v, R) {
      var h = '<div class="rg-hum phone-game">';
      var L = R.esc(v.leaderName);
      if (v.step === 'era') {
        if (v.leader) h += R.cue('🎵', 'Pick a music era', '选一个年代', 'ph-task') + R.deckGrid(v.eras, 'era') + '<div class="center">' + R.timer(v.endAt) + '</div>';
        else h += R.lookUp('🎵 ' + PD.L(L + ' is picking a music era', L + '在选年代'));
        return h + '</div>';
      }
      if (v.step === 'summary') {
        h += R.cue('🎵', 'The songs were…', '歌名揭晓', 'ph-task') + '<ol class="list hm-plist">' + v.rows.map(function (r) {
          return '<li class="hm-row ' + r.kind + '"><div class="hm-song">' + songHTML(r.song, R) + '</div><div class="hm-who">' + whoHTML(r, R) + '</div></li>';
        }).join('') + '</ol>';
        if (!v.allShown) h += ('<div class="muted center">👀 ' + PD.L('Look up', '看大屏幕') + '</div>');
        h += '<div class="ph-result ' + (v.myPts ? 'good' : '') + '">' + R.ptsBig(v.myPts) + '</div>';
        if (v.leader) h += R.gbtn(('🏆 ' + PD.L('See scores', '看分数')), 'done', '', 'gold wide');
        return h + '</div>';
      }
      var head = '<div class="hm-ph-top"><span class="hm-n" aria-label="' + PD.L('Song ' + (v.i + 1) + ' of ' + v.n, '第' + (v.i + 1) + '首，共' + v.n + '首') + '">🎵 ' + (v.i + 1) + ' / ' + v.n + '</span>' + (v.endAt && v.step === 'hum' ? R.timer(v.endAt, { tick: v.leader }) : '') + '</div>';
      if (v.leader) {
        h += head;
        var card = '<div class="card hm-card">' + songHTML(v.song, R, true) + '</div>';
        if (v.step === 'cover') {
          h += R.mascot('shh', 'mascot xs') + R.cue('🙈', 'Only you see this', '只有你能看', 'ph-task center') + card +
            ('<div class="center muted" aria-label="' + PD.L('Hum it, no words. Starts by itself in', '只哼不唱。马上自动开始') + '">🙊 ' + PD.L('Hum, no words', '只哼不唱') + ' · ⏱️ ') + R.timer(v.endAt) + '</div>' +
            R.gbtn(('🎤 ' + PD.L('Start humming', '开始')), 'start', '', 'primary wide tall') +
            (v.canSwap ? R.gbtn(('🔄 ' + PD.L('Swap song', '换一首')), 'swap', '', 'ghost wide', ' aria-label="' + PD.L('Don\'t know it? Swap song', '不会？换一首') + '"') : '');
        } else if (v.step === 'hum') {
          h += card + ('<div class="hm-rule">🙊 ' + PD.L('Hum it!', '只哼不唱') + '</div>') +
            (v.hint ? ('<div class="hm-phint">💡 ' + PD.L('You may say the singer', '可以说歌手名字') + '</div>') : '') +
            '<div class="hm-btns">' + R.gbtn(('✅ ' + PD.L('Got it!', '猜对了')), 'got', '', 'jade wide tall hm-got') +
            '<div class="row">' + R.gbtn(('💡 ' + PD.L('Hint', '提示')), 'hint', '', 'gold', v.hint ? ' disabled' : '') + R.gbtn(('⏭ ' + PD.L('Skip', '跳过')), 'skip', '', 'ghost') + '</div>' +
            (v.canSwap ? R.gbtn(('🔄 ' + PD.L('Swap song', '换一首')), 'swap', '', 'ghost wide') : '') + '</div>';
        } else if (v.step === 'who') {
          h += R.cue('🙋', 'Who said it first?', '谁先说的？', 'ph-task') +
            (v.buzzers.length ? '<div class="muted" aria-label="' + PD.L('Buzzed, in order', '抢答顺序') + '">🔔 1, 2, 3…</div>' + pickGrid(v.buzzers, R, true) : ('<div class="muted" aria-label="' + PD.L('Nobody buzzed. Pick who said it', '没人抢答。选是谁说的') + '">🔕 ' + PD.L('No buzz', '没人抢答') + '</div>')) +
            (v.rest.length ? (v.buzzers.length ? '<div class="muted" aria-label="' + PD.L('Didn\'t buzz', '没抢答') + '">🔕</div>' : '') + pickGrid(v.rest, R, false) : '') +
            '<div class="choice-grid">' + '<button type="button" class="choice none" data-act="g:who" data-v="none"><span class="choice-n">' +
            (v.resume ? PD.L('Nobody, keep humming', '没有人，继续') : PD.L('Nobody', '没有人')) + '</span></button></div>' +
            '<div class="center">' + R.timer(v.endAt) + '</div>';
        } else if (v.step === 'singer' && v.res) {
          h += '<div class="ph-task center">🎉 ' + PD.L(R.esc(R.name(v.res.by)) + ' got it! +' + v.res.pts, R.esc(R.name(v.res.by)) + '猜对了！+' + v.res.pts) + '</div>' +
            '<div class="card center" aria-label="' + PD.L('Did ' + R.esc(R.name(v.res.by)) + ' also name the singer?', R.esc(R.name(v.res.by)) + '也说出了歌手吗？') + '">🎤 ' + PD.L('Singer too?', '也说出了歌手吗？') + ' <b>' + R.esc(artistText(v.song)) + '</b></div>' +
            R.gbtn(('✅ ' + PD.L('Yes +1', '是的')), 'singer', 'yes', 'jade wide tall') + R.gbtn(('🎵 ' + PD.L('Just the title', '只说了歌名')), 'singer', 'no', 'ghost wide') +
            (v.canUndo ? R.gbtn(('↶ ' + PD.L('Oops, wrong person', '撤销')), 'oops', '', 'ghost wide small') : '');
        } else if (v.step === 'between' && v.res) {
          h += card + '<div class="ph-result ' + (v.res.kind === 'got' ? 'good' : '') + '"><div class="ph-big">' + resText(v.res, R) + '</div></div>' +
            R.gbtn(v.last ? ('🎵 ' + PD.L('Reveal', '揭晓')) : ('⏭ ' + PD.L('Next song', '下一首')), 'next', '', 'primary wide tall') +
            (v.canUndo ? R.gbtn(v.res.kind === 'skip' ? ('↶ ' + PD.L('Oops, keep humming', '撤销')) : ('↶ ' + PD.L('Oops, undo', '撤销')), 'oops', '', 'ghost wide') : '') +
            (v.canLate ? R.gbtn(('⏰ ' + PD.L('Got it at the buzzer', '最后一秒猜对了')), 'late', '', 'ghost wide', ' aria-label="' + PD.L('Someone got it at the buzzer', '有人在最后一秒猜对了') + '"') : '') +
            '<div class="center muted"><span aria-label="' + PD.L('Next in', '马上继续') + '">⏭ ⏱️</span> ' + R.timer(v.endAt) + '</div>';
        }
        return h + '</div>';
      }
      // everyone else
      h += head;
      if (v.step === 'cover') {
        h += R.lookUp('👂 ' + PD.L('Listen to ' + L, '听' + L + '哼歌'));
      } else if (v.step === 'hum') {
        h += R.cue('👂', 'Listen to ' + L + '!', '听' + L + '哼歌，说歌名', 'ph-task center') +
          (v.hint ? '<div class="hm-phint">💡 ' + PD.L(L + ' may say the singer', L + '可以说歌手名字') + '</div>' : '') +
          (v.myBuzz ? R.locked(PD.L('Buzzed ✓', '已抢答'), '#' + v.myBuzz + ' · 🗣️') :
            R.gbtn(('🔔 ' + PD.L('Buzz! I know it', '我知道！')), 'buzz', '', 'primary wide hm-buzzbtn'));
      } else if (v.step === 'who') {
        h += R.lookUp('🙋 ' + PD.L(L + ' picks who was first', L + '选谁先说的'));
      } else if ((v.step === 'singer' || v.step === 'between') && v.res) {
        var mine = v.res.by && v.res.by === R.me();
        h += '<div class="ph-result ' + (mine ? 'good' : '') + '"><div class="ph-big">' + (mine ? PD.L('You got it! +', '猜对了！+') + v.res.pts + ' 🎉' : resText(v.res, R)) + '</div>' +
          (v.step === 'between' && v.song ? ('<div class="card hm-card">' + PD.L('It was…', '这首歌是')) + songHTML(v.song, R) + '</div>' : '') + '</div>' + R.lookUp('');
      } else h += R.lookUp('');
      return h + '</div>';
    },

    css: [
      '.rg-hum .hm-top{display:flex;justify-content:space-between;align-items:center;gap:16px;width:100%;max-width:1100px;margin:0 auto}',
      '.rg-hum .hm-era{font-weight:800;font-size:var(--host-body)}',
      '.rg-hum .hm-dots{display:flex;gap:10px}',
      '.rg-hum .hm-dot{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;background:var(--surface);box-shadow:var(--shadow-sm)}',
      '.rg-hum .hm-dot.on{box-shadow:0 0 0 4px var(--gold)}',
      '.rg-hum .hm-dot.got{background:var(--jade-btn);color:var(--on-strong)}',
      '.rg-hum .hm-songno{font:700 var(--host-name) var(--font-head);text-align:center}',
      '.rg-hum .hm-hummer{display:flex;justify-content:center}',
      '.rg-hum .hm-play{display:flex;align-items:center;justify-content:center;gap:40px;flex-wrap:wrap}',
      '.rg-hum .hm-timer .rtimer{font-size:clamp(80px,16vh,180px);min-width:2.2em;height:2.2em}',
      '.rg-hum .hm-hint,.rg-hum .hm-phint{background:var(--butter);color:var(--ink);border-radius:var(--radius);padding:10px 18px;font-weight:800;text-align:center}',
      '.rg-hum .hm-hint{font-size:var(--host-body)}',
      '.rg-hum .hm-buzz .av-tick.first .tick{background:var(--gold);color:var(--ink)}',
      '.rg-hum .hm-win{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}',
      '.rg-hum .hm-reveal{text-align:center;font-size:var(--host-body);max-width:1100px;margin:0 auto}',
      '.rg-hum .hm-reveal .hm-t,.rg-hum .hm-reveal .hm-zh{font-family:var(--font-head);font-size:var(--host-word);line-height:1.1}',
      '.rg-hum .hm-list{font-size:var(--host-body)}',
      '.rg-hum .hm-row{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}',
      '.rg-hum .hm-row.got .hm-who{color:var(--good-text)}',
      '.rg-hum .hm-who{font-weight:800;display:flex;align-items:center;gap:8px}',
      '.rg-hum .hm-t{font-weight:900}',
      '.rg-hum .hm-sub{color:var(--ink-soft);font-weight:600}',
      '.rg-hum .hm-ph-top{display:flex;justify-content:space-between;align-items:center;gap:12px}',
      '.rg-hum .hm-n{font:800 20px var(--font-head)}',
      '.rg-hum .hm-card{text-align:center;padding:20px 14px;overflow-wrap:anywhere}',
      '.rg-hum .hm-card .hm-t{font-size:32px;line-height:1.15}',
      '.rg-hum .hm-card .hm-zh{font-size:42px;font-weight:900;line-height:1.15}',
      '.rg-hum .hm-card .hm-py{font-size:21px;margin-top:4px}',
      '.rg-hum .hm-card .hm-mean{font-size:17px;color:var(--ink-soft);margin-top:4px}',
      '.rg-hum .hm-card .hm-artist{font-size:21px;font-weight:700;margin-top:12px}',
      '.rg-hum .hm-card .hm-year{font-size:17px;color:var(--ink-soft)}',
      '.rg-hum .hm-rule{text-align:center;font-weight:800;font-size:18px}',
      '.rg-hum .hm-btns{display:flex;flex-direction:column;gap:10px}',
      '.rg-hum .hm-btns .row .btn{flex:1}',
      '.rg-hum .hm-got{min-height:76px;font-size:26px}',
      '.rg-hum .hm-buzzbtn{min-height:140px;font-size:28px;border-radius:var(--radius-lg)}',
      '.rg-hum .btn[disabled]{opacity:var(--off-opacity)}',
      '.rg-hum .hm-plist li{font-size:var(--phone-body)}',
      '.rg-hum .choice .hm-ord{margin-left:auto;font-weight:900;color:var(--red-dark)}'
    ].join('\n')
  });

  // ---------- small render helpers (pure strings) ----------
  // One language: a Chinese song shows its Chinese title and singer on Chinese screens, the English title on English ones.
  function artistText(s) { return s ? PD.L(s.artist, s.artistZh || s.artist) : ''; }
  function songHTML(s, R, big) {
    if (!s) return '';
    var h;
    if (s.titleZh && PD.lang === 'zh') h = '<div class="hm-zh" lang="zh-Hans">' + R.esc(s.titleZh) + '</div>';
    else h = '<div class="hm-t">' + R.esc(s.title) + '</div>';
    h += '<div class="hm-artist">' + R.esc(artistText(s)) + '</div><div class="hm-year">' + R.esc(String(s.year)) + '</div>';
    return big ? h : '<div class="hm-sum">' + h.replace(/hm-artist|hm-year/g, 'hm-sub') + '</div>';
  }
  function whoHTML(r, R) {
    if (r.kind === 'got') return R.av(r.by, 's', { bob: false }) + PD.L(R.esc(R.name(r.by)) + ' got it' + (r.hint ? ' (hint)' : '') + (r.singer ? ' + singer' : ''), R.esc(R.name(r.by)) + '猜对了' + (r.hint ? '（提示）' : '') + (r.singer ? ' + 歌手' : ''));
    return r.kind === 'skip' ? PD.L('Skipped', '跳过') : PD.L('Missed', '没猜出来');
  }
  function resText(r, R) {
    if (r.kind === 'got') return '✓ ' + PD.L(R.esc(R.name(r.by)) + ' got it! +' + r.pts + (r.singer ? ' (title + singer)' : r.hint ? ' (with hint)' : ''), R.esc(R.name(r.by)) + '猜对了！+' + r.pts + (r.singer ? '（歌名 + 歌手）' : r.hint ? '（用了提示）' : ''));
    return r.kind === 'skip' ? PD.L('Skipped', '跳过') : PD.L('Time\'s up! Nobody got it', '时间到！没人猜出来');
  }
  function pickGrid(ids, R, ordered) {
    return '<div class="choice-grid">' + ids.map(function (id, i) {
      return '<button type="button" class="choice" data-act="g:who" data-v="' + R.esc(id) + '">' + R.av(id, 's', { bob: false }) +
        '<span class="choice-n">' + R.esc(R.name(id)) + '</span>' + (ordered ? '<span class="hm-ord">#' + (i + 1) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
})(typeof window !== 'undefined' ? window : globalThis);
