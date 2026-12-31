/* Pass the Dumpling — game room: transports.
   Every transport hands the engine the same tiny connection object:

     conn = { id, open, send(obj), onMessage(fn), onOpen(fn), onClose(fn), onError(fn), close() }

   Host side:   PDR.transport.<kind>.host(code, { onConnection(conn), onStatus(status, detail) }) -> { close() }
   Phone side:  PDR.transport.<kind>.client(code) -> conn   (onError gets 'no-room' | 'timeout' | 'nolib' | other)

   Kinds:
   - peer:     PeerJS (pinned 1.5.4 UMD from a CDN) over its free public broker. Host peer id = 'ptd-' + CODE.
   - local:    BroadcastChannel between tabs of the same browser (?local=1), for trying it on one computer.
   - loopback: in-memory, for node tests (PDR.transport.loopback({manual:true}) then .pump()).
   Messages are plain JSON-safe objects. */
(function (root) {
  'use strict';
  var PDR = root.PDR = root.PDR || {};
  var T = PDR.transport = PDR.transport || {};
  var PREFIX = 'ptd-';
  T.PREFIX = PREFIX;
  T.PEERJS_URLS = [
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'
  ];

  var seq = 0;
  function makeConn(id) {
    var h = { message: [], open: [], close: [], error: [] };
    var c = {
      id: id || ('c' + (++seq)),
      open: false,
      closed: false,
      send: function () { return false; },
      close: function () { c._emit('close'); },
      onMessage: function (fn) { h.message.push(fn); return c; },
      onOpen: function (fn) { h.open.push(fn); return c; },
      onClose: function (fn) { h.close.push(fn); return c; },
      onError: function (fn) { h.error.push(fn); return c; },
      _emit: function (type, arg) {
        if (type === 'open') { if (c.open || c.closed) return; c.open = true; }
        if (type === 'close') { if (c.closed) return; c.closed = true; c.open = false; }
        var list = h[type] ? h[type].slice() : [];
        for (var i = 0; i < list.length; i++) {
          try { list[i](arg); } catch (e) { try { console.warn('conn handler', e); } catch (e2) { /* ignore */ } }
        }
      }
    };
    return c;
  }
  T.makeConn = makeConn;

  // ---------------- loopback (tests) ----------------
  T.loopback = function (opts) {
    opts = opts || {};
    var queue = [], hosts = {}, scheduled = false, n = 0;
    function schedule() {
      if (opts.manual || scheduled) return;
      scheduled = true;
      setTimeout(pump, 0);
    }
    function enqueue(fn) { queue.push(fn); schedule(); }
    function pump() {
      scheduled = false;
      var count = 0;
      while (queue.length) {
        queue.shift()();
        if (++count > 200000) throw new Error('loopback: message storm');
      }
      return count;
    }
    function pair(code) {
      var id = 'L' + (++n);
      var a = makeConn(id + 'c'), b = makeConn(id + 'h');
      function wire(from, to, dir) {
        from.send = function (obj) {
          if (!from.open) return false;
          var s = JSON.stringify(obj); // proves every message is plain JSON
          if (opts.tap) opts.tap(dir, from.id, s);
          enqueue(function () { if (to.open) to._emit('message', JSON.parse(s)); });
          return true;
        };
        from.close = function () {
          enqueue(function () { from._emit('close'); to._emit('close'); });
        };
      }
      wire(a, b, 'up');
      wire(b, a, 'down');
      a.drop = function () { a._emit('close'); b._emit('close'); }; // simulated network loss (both sides notice)
      a.peerSide = b;
      enqueue(function () {
        var h = hosts[code];
        if (!h) { a._emit('error', 'no-room'); a._emit('close'); return; }
        h.onConnection(b);
        b._emit('open');
        a._emit('open');
      });
      return a;
    }
    return {
      host: function (code, handlers) {
        hosts[code] = handlers;
        if (handlers.onStatus) enqueue(function () { handlers.onStatus('open'); });
        return { close: function () { delete hosts[code]; } };
      },
      client: pair,
      pump: pump,
      pending: function () { return queue.length; }
    };
  };

  // ---------------- PeerJS (real phones) ----------------
  var peerLib = null;
  function loadPeerJs() {
    if (peerLib) return peerLib;
    peerLib = new Promise(function (resolve, reject) {
      function found() {
        var P = root.Peer || (root.peerjs && (root.peerjs.Peer || root.peerjs.default));
        return typeof P === 'function' ? P : null;
      }
      if (found()) { resolve(found()); return; }
      var urls = T.PEERJS_URLS.slice();
      function next() {
        if (found()) { resolve(found()); return; }
        var u = urls.shift();
        if (!u) { peerLib = null; reject(new Error('nolib')); return; }
        var s = document.createElement('script');
        s.src = u; s.async = true; s.crossOrigin = 'anonymous';
        s.onload = function () { if (found()) resolve(found()); else next(); };
        s.onerror = next;
        document.head.appendChild(s);
      }
      next();
    });
    return peerLib;
  }
  T.loadPeerJs = loadPeerJs;

  function wrapDataConnection(dc, conn) {
    conn.send = function (obj) {
      if (!dc.open) return false;
      try { dc.send(obj); return true; } catch (e) { return false; }
    };
    conn.close = function () { try { dc.close(); } catch (e) { /* ignore */ } conn._emit('close'); };
    dc.on('open', function () { conn._emit('open'); });
    dc.on('data', function (d) {
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
      if (d && typeof d === 'object') conn._emit('message', d);
    });
    dc.on('close', function () { conn._emit('close'); });
    dc.on('error', function (e) { conn._emit('error', (e && e.type) || 'conn'); });
    // Notice dead ICE quickly (phone locked, Wi-Fi switch). The engine's heartbeat is the backstop.
    try {
      var pc = dc.peerConnection;
      if (pc) pc.addEventListener('iceconnectionstatechange', function () {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') conn.close();
      });
    } catch (e) { /* ignore */ }
    if (dc.open) conn._emit('open');
  }

  // ICE servers: Google STUN for direct links, plus the TURN relay in data/turn.js (window.PTD_TURN) for phones
  // whose network blocks direct links (cellular, guest Wi-Fi, iCloud Private Relay). PeerJS's own free TURN
  // servers are unreachable as of Dec 31 2026, so they are not used.
  function peerOpts(debug) {
    var ice = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
    var turn = root.PTD_TURN;
    if (turn && turn.length) ice = ice.concat(turn);
    return { debug: debug, config: { iceServers: ice, sdpSemantics: 'unified-plan' } };
  }
  T.peerOpts = peerOpts;

  T.peer = {
    host: function (code, handlers) {
      var peer = null, dead = false, everOpen = false, Peer = null;
      var probing = false, probeTimer = null, rcTimer = null, takenTimer = null, selfDrop = false;
      var PROBE_MS = (root.PTD_PROBE_MS > 0 ? root.PTD_PROBE_MS : 30000); // test hook: window.PTD_PROBE_MS
      function status(s, d) { dbg('status', s, d || ''); try { if (handlers.onStatus) handlers.onStatus(s, d); } catch (e) { /* ignore */ } }
      function dbg() { if (root.PTD_DEBUG) try { console.log.apply(console, ['[ptd-host]'].concat([].slice.call(arguments))); } catch (e) { /* ignore */ } }
      function make() {
        if (dead) return;
        peer = new Peer(PREFIX + code, peerOpts(1));
        T._hostPeer = peer; // debugging / tests only
        peer.on('open', function () { everOpen = true; clearTimeout(takenTimer); status('open'); });
        peer.on('connection', function (dc) {
          // The TV's own self-check (see probe()): answer it, never show it as a player.
          if (dc.metadata && dc.metadata.ptdProbe) {
            dc.on('open', function () { setTimeout(function () { try { dc.close(); } catch (e) { /* ignore */ } }, 300); });
            return;
          }
          var conn = makeConn('p-' + (dc.peer || ++seq));
          wrapDataConnection(dc, conn);
          handlers.onConnection(conn);
        });
        peer.on('disconnected', function () { if (!dead && !selfDrop) { status('reconnecting'); relink(1500); } });
        peer.on('error', function (err) {
          var t = (err && err.type) || 'error';
          if (t === 'unavailable-id') {
            // First open: the code really is in use, let the host pick another. A room that was already
            // open must keep its code (phones and the QR point at it): the broker frees the old id within
            // about a minute, so keep trying.
            if (!everOpen) { status('taken'); return; }
            status('reconnecting');
            clearTimeout(takenTimer);
            takenTimer = setTimeout(function () { rebuild(); }, 5000);
          } else if (t === 'peer-unavailable') { /* a phone left mid-connect; harmless */ }
          else status(T.BROKER_ERRORS.indexOf(t) >= 0 ? 'offline' : 'error', t);
        });
      }
      // Re-register with the broker under the same id. Keeps every phone's open data connection.
      // force: the self-check found the link dead even though PeerJS thinks it is fine, so drop it on purpose.
      function relink(wait, force) {
        if (dead || rcTimer) return;
        rcTimer = setTimeout(function () {
          rcTimer = null;
          if (dead || !peer) return;
          dbg('relink', 'force:', !!force, 'destroyed:', peer.destroyed, 'disconnected:', peer.disconnected);
          if (peer.destroyed) { rebuild(); return; }
          if (!peer.disconnected) {
            if (!force) return; // already back (a retry that is no longer needed)
            selfDrop = true; // our own disconnect() fires 'disconnected': don't treat it as a new drop
            try { peer.disconnect(); } catch (e) { /* ignore */ }
            selfDrop = false;
          }
          setTimeout(function () { try { if (!dead && peer && !peer.destroyed && peer.disconnected) peer.reconnect(); } catch (e) { /* ignore */ } }, 300);
        }, wait || 0);
      }
      // Last resort (the id is lost or the peer is gone): a fresh peer with the same room code.
      function rebuild() {
        if (dead) return;
        var old = peer;
        if (old && !old.destroyed && old.open) return;
        // Keep any phones that are still connected on the old peer: only drop it if it is destroyed.
        if (old && !old.destroyed && Object.keys(old.connections || {}).length) { relink(0); return; }
        try { if (old) old.destroy(); } catch (e) { /* ignore */ }
        make();
      }
      // Self-check: can a phone reach this room right now? Dial our own room code from a throwaway peer.
      // Catches the silent "zombie" case (after a laptop sleep or frozen tab, the broker still lists the room
      // but phones' join requests never arrive). On failure, re-register so phones can join again.
      function probe() {
        if (dead || probing || !peer || !everOpen) return;
        if (peer.destroyed) { rebuild(); return; }
        if (peer.disconnected) { relink(0); return; }
        probing = true;
        var p2 = null, done = false;
        function end(ok) {
          if (done) return;
          dbg('probe', ok ? 'ok' : 'FAILED', 'probe reached broker:', !!(p2 && p2.open));
          done = true; probing = false;
          clearTimeout(t);
          var reached = !!(p2 && p2.open); // read before destroy() clears it
          try { if (p2) p2.destroy(); } catch (e) { /* ignore */ }
          // Only blame our own link if the probe itself reached the broker (otherwise the internet is down).
          if (!ok && !dead && reached) { status('reconnecting'); relink(0, true); }
        }
        var t = setTimeout(function () { end(false); }, 12000);
        try {
          p2 = new Peer(peerOpts(0));
          p2.on('open', function () {
            var dc = p2.connect(PREFIX + code, { reliable: true, metadata: { ptdProbe: 1 } });
            dc.on('open', function () { end(true); });
            dc.on('error', function () { end(false); });
          });
          p2.on('error', function (e) { if (e && e.type === 'peer-unavailable') { status('reconnecting'); relink(0, true); } end(true); });
        } catch (e) { end(true); }
      }
      T._hostProbe = probe; // tests only
      function wake() { if (!document.hidden) setTimeout(probe, 1500); }
      loadPeerJs().then(function (P) {
        if (dead) return;
        Peer = P;
        make();
        probeTimer = setInterval(probe, PROBE_MS);
        try { document.addEventListener('visibilitychange', wake); root.addEventListener('online', wake); root.addEventListener('focus', wake); } catch (e) { /* ignore */ }
      }, function () { status('nolib'); });
      return { close: function () {
        dead = true; clearInterval(probeTimer); clearTimeout(rcTimer); clearTimeout(takenTimer);
        try { document.removeEventListener('visibilitychange', wake); root.removeEventListener('online', wake); root.removeEventListener('focus', wake); } catch (e) { /* ignore */ }
        try { if (peer) peer.destroy(); } catch (e) { /* ignore */ }
      } };
    },
    client: function (code) {
      var conn = makeConn();
      var peer = null, done = false, dialed = false, rcTimer = null, rcDelay = 1500;
      var timer = setTimeout(function () { if (!conn.open) fail('timeout'); }, 15000);
      function fail(type) {
        if (done) return;
        done = true;
        clearTimeout(timer); clearTimeout(rcTimer);
        conn._emit('error', type);
        conn._emit('close');
        try { if (peer) peer.destroy(); } catch (e) { /* ignore */ }
      }
      // Once the device-to-device link is open, the broker is no longer needed: a dropped websocket to it
      // (common on phones) must not end a working game. Reconnect to the broker in the background instead,
      // like the host does; the DataConnection stays open. Real drops still close it (dc close, ICE failed,
      // the engine's heartbeat).
      function reconnectSoon() {
        if (done || rcTimer) return;
        var wait = rcDelay;
        rcDelay = Math.min(30000, rcDelay * 2);
        rcTimer = setTimeout(function () {
          rcTimer = null;
          if (done || !peer || peer.destroyed) return;
          try { if (peer.disconnected !== false) peer.reconnect(); } catch (e) { /* ignore */ }
        }, wait);
      }
      var baseClose = function () {
        done = true; clearTimeout(timer); clearTimeout(rcTimer);
        try { if (peer) peer.destroy(); } catch (e) { /* ignore */ }
        conn._emit('close');
      };
      conn.close = baseClose;
      loadPeerJs().then(function (Peer) {
        if (done) return;
        peer = new Peer(peerOpts(1));
        peer.on('open', function () {
          if (done) return;
          rcDelay = 1500;
          if (dialed) return; // 'open' fires again after a broker reconnect: keep the link we have
          dialed = true;
          var dc = peer.connect(PREFIX + code, { reliable: true });
          wrapDataConnection(dc, conn);
          conn.close = function () { try { dc.close(); } catch (e) { /* ignore */ } baseClose(); };
          conn.onOpen(function () { clearTimeout(timer); });
          conn.onClose(function () { if (!done) { done = true; clearTimeout(rcTimer); try { peer.destroy(); } catch (e) { /* ignore */ } } });
        });
        peer.on('disconnected', function () {
          if (done) return;
          if (conn.open) reconnectSoon(); // before the link opens, the 15 s timeout decides
        });
        peer.on('error', function (err) {
          var t = (err && err.type) || 'error';
          if (conn.open) { // the link is up: broker trouble is harmless, everything else is reported by the link itself
            if (T.BROKER_ERRORS.indexOf(t) >= 0) reconnectSoon();
            return;
          }
          fail(t === 'peer-unavailable' ? 'no-room' : t);
        });
      }, function () { fail('nolib'); });
      return conn;
    }
  };
  T.BROKER_ERRORS = ['network', 'disconnected', 'server-error', 'socket-error', 'socket-closed'];

  // ---------------- BroadcastChannel (same browser, for trying it out) ----------------
  T.local = {
    host: function (code, handlers) {
      var ch = new BroadcastChannel('ptd-local-' + code);
      var conns = {};
      ch.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.to !== 'host') return;
        if (m.k === 'connect') {
          if (conns[m.from]) conns[m.from]._emit('close');
          var c = makeConn('b-' + m.from);
          c.send = function (obj) { if (!c.open) return false; ch.postMessage({ to: m.from, k: 'msg', d: JSON.parse(JSON.stringify(obj)) }); return true; };
          c.close = function () { ch.postMessage({ to: m.from, k: 'close' }); delete conns[m.from]; c._emit('close'); };
          conns[m.from] = c;
          handlers.onConnection(c);
          c._emit('open');
          ch.postMessage({ to: m.from, k: 'accept' });
        } else if (m.k === 'msg' && conns[m.from]) conns[m.from]._emit('message', m.d);
        else if (m.k === 'close' && conns[m.from]) { var cc = conns[m.from]; delete conns[m.from]; cc._emit('close'); }
        else if (m.k === 'probe') ch.postMessage({ to: m.from, k: 'here' });
      };
      setTimeout(function () { if (handlers.onStatus) handlers.onStatus('open'); }, 0);
      return { close: function () { Object.keys(conns).forEach(function (k) { conns[k].close(); }); ch.close(); } };
    },
    client: function (code) {
      var me = 'x' + Math.random().toString(36).slice(2, 10);
      var ch = new BroadcastChannel('ptd-local-' + code);
      var conn = makeConn('b-' + me);
      var timer = setTimeout(function () { if (!conn.open) { conn._emit('error', 'no-room'); conn.close(); } }, 2500);
      conn.send = function (obj) { if (!conn.open) return false; ch.postMessage({ to: 'host', from: me, k: 'msg', d: JSON.parse(JSON.stringify(obj)) }); return true; };
      conn.close = function () {
        clearTimeout(timer);
        try { ch.postMessage({ to: 'host', from: me, k: 'close' }); ch.close(); } catch (e) { /* ignore */ }
        conn._emit('close');
      };
      ch.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.to !== me) return;
        if (m.k === 'accept') { clearTimeout(timer); conn._emit('open'); }
        else if (m.k === 'msg') conn._emit('message', m.d);
        else if (m.k === 'close') { try { ch.close(); } catch (e) { /* ignore */ } conn._emit('close'); }
      };
      ch.postMessage({ to: 'host', from: me, k: 'connect' });
      return conn;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
