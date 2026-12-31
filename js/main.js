/* Pass the Dumpling — game room: start page and router.
   ?room=ABCD  -> a player's phone (code prefilled from the QR code / link)
   ?host=1     -> the host screen
   (nothing)   -> choose: host on this screen, or join with a code
   &local=1    -> use the same-browser test transport (tabs on one computer) instead of PeerJS */
(function (root) {
  'use strict';
  var PDR = root.PDR, PD = root.PD;
  var q = {};
  try { new URLSearchParams(location.search).forEach(function (v, k) { q[k] = v; }); } catch (e) { /* old browser */ }
  var kind = q.local === '1' ? 'local' : 'peer';
  var app = document.getElementById('app');
  function setTitle() { try { document.title = PD.L('Pass the Dumpling · Game room', '传饺子 · 游戏室'); } catch (e) { /* ignore */ } }
  setTitle();
  PD.onLang(setTitle);

  function landing() {
    document.body.className = 'landing';
    if (PD.theme) PD.theme.show('lobby');
    var resume = null;
    try { var s = JSON.parse(sessionStorage.getItem('ptd-host-v1') || 'null'); if (s && s.code && s.phase !== 'ended') resume = s.code; } catch (e) { /* ignore */ }
    app.innerHTML =
      '<div class="land">' + PD.langPill('land-lang') +
      '<div class="land-hero">' + PD.mascot('happy', 'mascot') +
      ('<h1 class="land-title">' + PD.L('Pass the Dumpling', '传饺子') + '</h1>') +
      ('<div class="land-sub">🥟 ' + PD.L('Family game room', '全家派对游戏') + '</div></div>') +
      '<div class="land-cards">' +
      ('<section class="card land-card"><div class="lc-h">📺 ' + PD.L('Big screen', '大屏幕') + '</div>') +
      ('<div class="muted" aria-label="' + PD.L('Open this on the TV, iPad or laptop everyone can see. It shows the room code and plays the sound.', '在大家都能看到的电视、iPad或电脑上打开。它会显示房间号并播放声音。') + '">💻 ' + PD.L('TV / laptop', '大家都能看到的屏幕') + '</div>') +
      '<button type="button" class="btn primary wide tall" id="hostBtn">' + (resume ? '🔁 ' + PD.L('Reopen room ', '重开房间') + PD.esc(resume) : ('📺 ' + PD.L('Host a room', '开房间'))) + '</button>' +
      (resume ? ('<button type="button" class="btn ghost wide" id="freshBtn">✨ ' + PD.L('New room', '新房间') + '</button>') : '') + '</section>' +
      ('<section class="card land-card"><div class="lc-h">📱 ' + PD.L('My phone', '我的手机') + '</div>') +
      ('<div class="muted" aria-label="' + PD.L('Scan the QR code on the big screen, or type its 4-letter code.', '扫大屏幕上的二维码，或输入4个字母的房间号。') + '">📷 ' + PD.L('Scan or 🔑 code', '扫码或输入房间号') + '</div>') +
      '<form id="joinForm" class="join-form"><input class="code-in" id="codeIn" maxlength="4" placeholder="ABCD" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="' + PD.L('Room code', '房间号') + '">' +
      ('<button type="submit" class="btn gold wide tall">' + PD.L('Join', '加入') + '</button><div class="form-msg" id="landMsg" role="status"></div></form></section>') +
      '</div>' +
      ('<div class="muted land-foot" aria-label="' + PD.L('No sign-in. Names and photos only travel between the phones and the big screen tonight, and are never uploaded anywhere.', '不用注册。名字和照片今晚只在手机和大屏幕之间传，不会上传到任何地方。') + '">🔒 ' + PD.L('No sign-in · No uploads', '不用注册 · 不上传') + '</div>') +
      '</div>';
    document.getElementById('hostBtn').addEventListener('click', function () { goHost(false); });
    var fresh = document.getElementById('freshBtn');
    if (fresh) fresh.addEventListener('click', function () { goHost(true); });
    var inp = document.getElementById('codeIn');
    inp.addEventListener('input', function () { inp.value = String(inp.value || '').toUpperCase().replace(/[^A-Z]/g, '').replace(/[IO]/g, '').slice(0, 4); });
    document.getElementById('joinForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var c = inp.value.toUpperCase();
      if (!PDR.validCode(c)) { document.getElementById('landMsg').textContent = PD.L('Room codes are 4 letters, like ABCD.', '房间号是4个字母，比如 ABCD。'); return; }
      location.href = location.pathname + '?room=' + c + (kind === 'local' ? '&local=1' : '');
    });
  }

  function goHost(fresh) {
    if (fresh) { try { sessionStorage.removeItem('ptd-host-v1'); } catch (e) { /* ignore */ } }
    try { history.replaceState(null, '', location.pathname + '?host=1' + (kind === 'local' ? '&local=1' : '')); } catch (e) { /* ignore */ }
    PDR.hostApp.start({ kind: kind, fresh: fresh, fromClick: true });
  }

  if (q.room) PDR.phoneApp.start({ code: q.room, kind: kind });
  else if (q.host) PDR.hostApp.start({ kind: kind });
  else { landing(); PD.onLang(function () { if (document.body.className === 'landing') landing(); }); }
})(window);
