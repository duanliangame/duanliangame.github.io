/* ---------- 联机大厅界面 ---------- */
function buildOnline() {
  const B = $('#onBody'), sub = $('#onSub'); if (!B) return;
  $('#onRank').hidden = !ACC.sb;
  if (ACC.state !== 'in') {
    sub.textContent = '';
    B.innerHTML = ACC.state === 'off' ? '<p>联机需要账户服务，作者还没开通。</p>' : `<p>联机对战需要先登录账户，对手会看到你的昵称、头像和称号。</p><div class="actions" style="justify-content:flex-start"><button class="btn primary" data-go="PG_ACCOUNT">去登录 / 注册</button></div>`;
    return;
  }
  lobbyJoin(); lobbyInvites();
  sub.textContent = '和在线玩家实时对战，或者找好友切磋';
  const q = NET.status === 'queue', nIn = frIncoming().length, keep = ($('#frName') || {}).value || '', roomCode = $('#onCode')?.value || '';
  const tabs = `<div class="tabs ontabs"><button data-ontab="lobby" aria-selected="${NET.tab === 'lobby'}">在线大厅</button><button data-ontab="friends" aria-selected="${NET.tab === 'friends'}">好友${nIn ? ` <em class="badge">${nIn}</em>` : ''}</button></div>`;
  if (NET.tab === 'friends') { B.innerHTML = tabs + '<div id="frPanel"></div>'; renderFriends(keep); return; }
  B.innerHTML = tabs + `<div class="onact">
    <button class="btn primary" id="onQuick">${q ? '取消匹配' : '快速匹配'}</button>
    <button class="btn" id="onCreate"${q ? ' disabled' : ''}>创建房间</button>
    <span class="join"><input id="onCode" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="4 位房间号"><button class="btn" id="onJoin"${q ? ' disabled' : ''}>加入房间</button></span>
  </div>
  <p class="hint" id="onState">${q ? '正在按段位分找对手…等待越久，匹配范围越大' : '创建房间后把房间号发给好友，或者直接邀请下面的在线玩家。'}</p>
  <h3>在线玩家 <small class="mute" id="onCount"></small></h3><div class="plist" id="onList"></div>`;
  $('#onCode').value = roomCode;
  renderPlayers();
}
function renderPlayers() {
  const L = $('#onList'); if (!L) return;
  const me = ACC.user.id, ms = NET.members.slice().sort((a, b) => (a.uid === me ? -1 : b.uid === me ? 1 : (b.rating || 0) - (a.rating || 0)));
  $('#onCount') && ($('#onCount').textContent = ms.length ? `${ms.length} 人` : '');
  const ST = { idle: '空闲', queue: '匹配中', room: '对战中' };
  L.innerHTML = ms.length ? ms.map(m => `<div class="prow">${avHTML(m.avatar)}<div><b>${esc(m.nick)}</b>${m.title ? `<span class="ptitle">${esc(m.title)}</span>` : ''}<small>段位分 ${Number(m.rating) || 1000} · 联机 ${Number(m.wins) || 0} 胜 / ${Number(m.games) || 0} 场 · ${ST[m.status] || ''}</small></div>
    ${m.uid === me ? '<span class="mute">你</span>' : `<button class="btn" data-inv="${esc(m.uid)}"${m.status === 'room' ? ' disabled' : ''}>邀请</button>`}</div>`).join('') : '<p class="hint">正在连接大厅…</p>';
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'onQuick') { if (NET.queue) queueStop(); else queueStart(); return; }
  if (b.id === 'onCreate') { roomJoin(null, true); return; }
  if (b.id === 'onJoin') { joinByCode(); return; }
  if (b.id === 'copyRoom') { copyRoom(); return; }
  if (b.dataset.inv) { sendRoomInvite(b.dataset.inv); return; }
  if (b.id === 'invYes') {
    const p = NET.invite; hideInvite();
    if (p && Date.parse(p.expires) > Date.now()) {
      queueStop(); roomJoin(p.code, false, { room: p.id, peer: p.uid });
    }
    return;
  }
  if (b.id === 'invNo') {
    const p = NET.invite; hideInvite();
    if (p) backendCall('room_decline', { p_room: p.id }).then(lobbyInvites).catch(e => toast('操作失败：' + errCN(e)));
    return;
  }
  if (b.id === 'onBack') { go('PG_TITLE'); return; }
  if (b.id === 'quitNo') { modalClose(); return; }
  if (b.id === 'quitYes') { modalClose(); lsQuit(); return; }
});
function joinByCode() {
  const code = $('#onCode')?.value.trim();
  if (!/^\d{4}$/.test(code || '')) { toast('请输入 4 位数字房间号'); return; }
  roomJoin(code, false);
}
async function copyRoom() {
  try { await navigator.clipboard.writeText(ROOM.code); toast('房间号已复制'); }
  catch (e) { toast(`房间号 ${ROOM.code}`); }
}
