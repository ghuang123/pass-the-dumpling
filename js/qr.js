/* Pass the Dumpling — game room: compact QR code encoder (byte mode, versions 1–10,
   error correction M). Written for this project; no network, no library.
   PDR.qr.matrix(text) -> array of rows of booleans (true = dark)
   PDR.qr.svg(text, {px, margin, dark, light, label}) -> '<svg …>' string */
(function (root) {
  'use strict';
  var PDR = root.PDR = root.PDR || {};

  // Error correction level M, versions 1..10: [ecCodewordsPerBlock, [count, dataCodewords], [count, dataCodewords]?]
  var BLOCKS_M = [null,
    [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]],
    [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  var ECL_BITS_M = 0; // L=1, M=0, Q=3, H=2

  // ---------- GF(256) and Reed–Solomon ----------
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function rsGenerator(deg) {
    var g = [1];
    for (var i = 0; i < deg; i++) {
      var next = new Array(g.length + 1);
      for (var k = 0; k < next.length; k++) next[k] = 0;
      for (var j = 0; j < g.length; j++) {
        next[j] ^= g[j];                       // * x
        next[j + 1] ^= gmul(g[j], EXP[i]);     // * alpha^i
      }
      g = next;
    }
    return g; // g[0] = 1 (highest degree first)
  }
  function rsRemainder(data, deg) {
    var gen = rsGenerator(deg);
    var res = new Array(deg);
    for (var i = 0; i < deg; i++) res[i] = 0;
    for (var d = 0; d < data.length; d++) {
      var factor = data[d] ^ res[0];
      res.shift(); res.push(0);
      for (var k = 0; k < deg; k++) res[k] ^= gmul(gen[k + 1], factor);
    }
    return res;
  }

  function utf8(text) {
    var s = unescape(encodeURIComponent(String(text)));
    var out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0xff);
    return out;
  }
  function dataCodewords(v) {
    var b = BLOCKS_M[v], n = b[1][0] * b[1][1];
    if (b[2]) n += b[2][0] * b[2][1];
    return n;
  }

  // ---------- build codewords ----------
  function encodeCodewords(bytes, v) {
    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    var cap = dataCodewords(v) * 8;
    put(4, 4);                                  // byte mode
    put(bytes.length, v <= 9 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) put(bytes[i], 8);
    for (var t = 0; t < 4 && bits.length < cap; t++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (var k = 0; k < bits.length; k += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[k + j];
      cw.push(b);
    }
    for (var p = 0; cw.length < dataCodewords(v); p++) cw.push(p % 2 ? 0x11 : 0xEC);
    // split into blocks, add EC, interleave
    var spec = BLOCKS_M[v], ec = spec[0], blocks = [], off = 0;
    [spec[1], spec[2]].forEach(function (grp) {
      if (!grp) return;
      for (var n = 0; n < grp[0]; n++) {
        var d = cw.slice(off, off + grp[1]); off += grp[1];
        blocks.push({ d: d, e: rsRemainder(d, ec) });
      }
    });
    var out = [], maxD = 0;
    blocks.forEach(function (bl) { maxD = Math.max(maxD, bl.d.length); });
    for (var c = 0; c < maxD; c++) blocks.forEach(function (bl) { if (c < bl.d.length) out.push(bl.d[c]); });
    for (var e = 0; e < ec; e++) blocks.forEach(function (bl) { out.push(bl.e[e]); });
    return out;
  }

  // ---------- matrix ----------
  function make(text, forcedMask) {
    var bytes = utf8(text);
    var v = 0;
    for (var t = 1; t <= 10; t++) {
      if (4 + (t <= 9 ? 8 : 16) + bytes.length * 8 <= dataCodewords(t) * 8) { v = t; break; }
    }
    if (!v) throw new Error('QR: text too long');
    var size = 17 + 4 * v;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) {
      mod.push(new Array(size)); fn.push(new Array(size));
      for (var x = 0; x < size; x++) { mod[y][x] = false; fn[y][x] = false; }
    }
    function setF(x, y, dark) { mod[y][x] = !!dark; fn[y][x] = true; }

    // timing
    for (var i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    // finders + separators
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var xx = cx + dx, yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        setF(xx, yy, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    // alignment
    var al = ALIGN[v], na = al.length;
    for (var a = 0; a < na; a++) for (var b = 0; b < na; b++) {
      if ((a === 0 && b === 0) || (a === 0 && b === na - 1) || (a === na - 1 && b === 0)) continue;
      for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) {
        setF(al[a] + ax, al[b] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
      }
    }
    // reserve format areas (drawn per mask) and dark module
    function drawFormat(mask) {
      var data = (ECL_BITS_M << 3) | mask;
      var rem = data;
      for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      function bit(n) { return ((bits >>> n) & 1) !== 0; }
      for (var q = 0; q <= 5; q++) setF(8, q, bit(q));
      setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
      for (var r = 9; r < 15; r++) setF(14 - r, 8, bit(r));
      for (var s = 0; s < 8; s++) setF(size - 1 - s, 8, bit(s));
      for (var u = 8; u < 15; u++) setF(8, size - 15 + u, bit(u));
      setF(8, size - 8, true);
    }
    drawFormat(0);
    // version info (v >= 7)
    if (v >= 7) {
      var vr = v;
      for (var k2 = 0; k2 < 12; k2++) vr = (vr << 1) ^ ((vr >>> 11) * 0x1F25);
      var vbits = (v << 12) | vr;
      for (var n = 0; n < 18; n++) {
        var bt = ((vbits >>> n) & 1) !== 0;
        var aa = size - 11 + (n % 3), bb = Math.floor(n / 3);
        setF(aa, bb, bt); setF(bb, aa, bt);
      }
    }
    // data
    var cw = encodeCodewords(bytes, v), idx = 0, total = cw.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var xx2 = right - j;
          var up = ((right + 1) & 2) === 0;
          var yy2 = up ? size - 1 - vert : vert;
          if (!fn[yy2][xx2] && idx < total) {
            mod[yy2][xx2] = ((cw[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0;
            idx++;
          }
        }
      }
    }
    function maskFn(m, x, y) {
      switch (m) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return x * y % 2 + x * y % 3 === 0;
        case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
        default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
      }
    }
    function applyMask(m) {
      for (var y3 = 0; y3 < size; y3++) for (var x3 = 0; x3 < size; x3++) {
        if (!fn[y3][x3] && maskFn(m, x3, y3)) mod[y3][x3] = !mod[y3][x3];
      }
    }
    function penalty() {
      var p = 0, yy, xx, run, c, k;
      for (var pass = 0; pass < 2; pass++) {
        for (yy = 0; yy < size; yy++) {
          run = 1;
          for (xx = 1; xx <= size; xx++) {
            var cur = xx < size ? (pass ? mod[xx][yy] : mod[yy][xx]) : null;
            var prev = pass ? mod[xx - 1][yy] : mod[yy][xx - 1];
            if (cur === prev) run++;
            else { if (run >= 5) p += 3 + (run - 5); run = 1; }
          }
          // finder-like 1:1:3:1:1 with 4 light on a side
          for (xx = 0; xx + 10 < size; xx++) {
            var line = '';
            for (k = 0; k < 11; k++) line += (pass ? mod[xx + k][yy] : mod[yy][xx + k]) ? '1' : '0';
            if (line === '10111010000' || line === '00001011101') p += 40;
          }
        }
      }
      for (yy = 0; yy < size - 1; yy++) for (xx = 0; xx < size - 1; xx++) {
        c = mod[yy][xx];
        if (c === mod[yy][xx + 1] && c === mod[yy + 1][xx] && c === mod[yy + 1][xx + 1]) p += 3;
      }
      var dark = 0;
      for (yy = 0; yy < size; yy++) for (xx = 0; xx < size; xx++) if (mod[yy][xx]) dark++;
      var tot = size * size;
      p += Math.floor(Math.abs(dark * 20 - tot * 10) / tot) * 10;
      return p;
    }
    var best = forcedMask, bestP = Infinity;
    if (best == null) {
      for (var mm = 0; mm < 8; mm++) {
        applyMask(mm); drawFormat(mm);
        var pp = penalty();
        if (pp < bestP) { bestP = pp; best = mm; }
        applyMask(mm);
      }
    }
    applyMask(best); drawFormat(best);
    return { size: size, version: v, mask: best, modules: mod };
  }

  function matrix(text, mask) { return make(text, mask).modules; }

  function svg(text, o) {
    o = o || {};
    var q = make(text);
    var m = o.margin == null ? 4 : o.margin;
    var n = q.size + 2 * m;
    var d = '';
    for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) {
      if (q.modules[y][x]) d += 'M' + (x + m) + ' ' + (y + m) + 'h1v1h-1z';
    }
    var px = o.px || 240;
    return '<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + px + '" height="' + px +
      '" shape-rendering="crispEdges" role="img" aria-label="' + String(o.label || ((root.PD && root.PD.L) ? root.PD.L('QR code', '二维码') : 'QR code')).replace(/[<>&"]/g, '') + '">' +
      '<rect width="' + n + '" height="' + n + '" fill="' + (o.light || '#ffffff') + '"/>' +
      '<path d="' + d + '" fill="' + (o.dark || '#000000') + '"/></svg>';
  }

  PDR.qr = { make: make, matrix: matrix, svg: svg, _rs: rsRemainder };
})(typeof window !== 'undefined' ? window : globalThis);
