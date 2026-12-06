/* ---------- 好友：加好友、好友列表（在线状态）、邀请切磋、加入好友的房间 ----------
   好友关系存在 friendships 表（见 supabase_setup.sql）；在线状态来自大厅 presence。
   好友切磋（ROOM.spar）不计战绩，房主可以选一局定胜负 / 三局两胜 / 五局三胜。 */
NET.fr = { rows: [], prof: {}, loaded: false, busy: false };
NET.tab = 'lobby';
async function frLoad() {
  if (ACC.state !== 'in' || !ACC.sb) return;
  const uid = ACC.user.id, state = NET.fr;
  if (state.loading) { state.refresh = true; return; }
  state.loading = true;
  try {
    const { data, error } = await ACC.sb.from('friendships').select('*'); if (error) throw error;
    const rows = (data || []).filter(r => r.requester === uid || r.addressee === uid);
    const ids = [...new Set(rows.map(r => r.requester === uid ? r.addressee : r.requester))];
    if (ids.length) {
      const p = await ACC.sb.from('profiles').select('id,username,nickname,avatar,title').in('id', ids);
      if (p.error) throw p.error;
      state.prof = Object.fromEntries((p.data || []).map(x => [x.id, x]));
    } else state.prof = {};
    state.rows = rows; state.err = '';
  } catch (e) { state.err = errCN(e); }
  finally { state.loading = false; state.loaded = true; }
  if (ACC.user?.id !== uid || NET.fr !== state) return;
  if (state.refresh) { state.refresh = false; frLoad(); }
  frBadge(); if (G.page === 'PG_ONLINE' && NET.tab === 'friends') renderFriends();
  if (G.page === 'PG_SELECT' && G.mode === 'online' && !ROOM.peer && $('#frInvList')) $('#frInvList').innerHTML = frRoomInviteHTML();
}
function renderFriends(keep = $('#frName')?.value || '') {
  const panel = $('#frPanel'); if (!panel) return;
  // Presence updates should not replace an input while the player is typing.
  if (document.activeElement === $('#frName')) return;
  panel.innerHTML = frHTML();
  if ($('#frName')) $('#frName').value = keep;
}
const frOther = r => r.requester === ACC.user.id ? r.addressee : r.requester;
/* 收到好友请求 / 同意的广播：重新读好友表，名字取自数据库（广播里的内容不可信） */
async function frNotify(from, kind) {
  if (typeof from !== 'string') return;
  await frLoad();
  const me = ACC.user?.id; if (!me) return;
  const r = NET.fr.rows.find(x => frOther(x) === from && (kind === 'fr' ? x.status === 'pending' && x.addressee === me : x.status === 'accepted'));
  if (!r) return;
  const p = NET.fr.prof[from]; SFX.play('ui');
  toast(kind === 'fr' ? `${p ? p.nickname : '有人'} 想加你为好友` : `${p ? p.nickname : '对方'} 同意了你的好友请求`);
}
const frFriends = () => NET.fr.rows.filter(r => r.status === 'accepted');
const frIncoming = () => NET.fr.rows.filter(r => r.status === 'pending' && r.addressee === ACC.user.id);
const frOutgoing = () => NET.fr.rows.filter(r => r.status === 'pending' && r.requester === ACC.user.id);
const frIsFriend = uid => frFriends().some(r => frOther(r) === uid);
function frBadge() { const n = ACC.state === 'in' ? frIncoming().length : 0; const b = $('#frBadge'); if (b) { b.textContent = n; b.hidden = !n; } }
async function frAdd(name) {
  const u = String(name || '').trim().toLowerCase();
  if (!UNAME.test(u)) { toast('账号名是 3–16 位小写字母、数字或下划线'); return; }
  if (u === (ACC.profile || {}).username) { toast('不能加自己为好友'); return; }
  const uid = ACC.user?.id, state = NET.fr;
  if (!uid || state.busy) return; state.busy = true;
  try {
    const { data: p, error } = await ACC.sb.from('profiles').select('id,username,nickname,avatar,title').eq('username', u).maybeSingle(); if (error) throw error;
    if (ACC.user?.id !== uid || NET.fr !== state) return;
    if (!p) { toast(`没有找到账号「${u}」`); return; }
    state.prof[p.id] = p;
    const ex = state.rows.find(r => frOther(r) === p.id);
    if (ex && ex.status === 'accepted') { toast(`${p.nickname} 已经是你的好友了`); return; }
    if (ex && ex.addressee === uid) { await frAccept(ex.id); return; }
    if (ex) { toast('已经发过请求了，等对方同意'); return; }
    const r = await ACC.sb.from('friendships').insert({ requester: uid, addressee: p.id }).select().single(); if (r.error) throw r.error;
    if (ACC.user?.id !== uid || NET.fr !== state) return;
    lobbySend('fr', { to: p.id }); toast(`已向 ${p.nickname} 发送好友请求`); const i = $('#frName'); if (i) i.value = ''; await frLoad();
  } catch (e) { toast('加好友失败：' + errCN(e)); } finally { state.busy = false; }
}
async function frAccept(id) {
  const r = NET.fr.rows.find(x => x.id === id); if (!r) return;
  try { const { error } = await ACC.sb.from('friendships').update({ status: 'accepted' }).eq('id', id); if (error) throw error; lobbySend('fra', { to: r.requester }); const p = NET.fr.prof[r.requester]; toast(`已和 ${p ? p.nickname : '对方'} 成为好友`); await frLoad(); }
  catch (e) { toast('操作失败：' + errCN(e)); }
}
async function frRemove(id, quiet) {
  const r = NET.fr.rows.find(x => x.id === id);
  try { const { error } = await ACC.sb.from('friendships').delete().eq('id', id); if (error) throw error; if (r) lobbySend('frd', { to: frOther(r) }); if (!quiet) toast('已删除'); await frLoad(); }
  catch (e) { toast('操作失败：' + errCN(e)); }
}
function frOnStatus(uid) {
  const m = NET.members.find(x => x.uid === uid); if (!m) return { on: false, t: '离线' };
  if (m.status === 'room' && m.room && m.roomId && m.open) return { on: true, m, t: m.spar ? '在切磋房间里等人' : '在房间里等人', join: m.room };
  return { on: true, m, t: { idle: '在线', queue: '匹配中', room: '对战中' }[m.status] || '在线' };
}

function frHTML() {
  if (!NET.fr.loaded) { frLoad(); return '<p class="hint">正在读取好友…</p>'; }
  const prof = id => NET.fr.prof[id] || { nickname: '？', avatar: 'CH_JIN', username: '' };
  const row = (id, right, sub) => { const p = prof(id); return `<div class="prow">${avHTML(p.avatar)}<div><b>${esc(p.nickname)}</b>${titleOf(p) ? `<span class="ptitle">${esc(titleOf(p))}</span>` : ''}<small>@${esc(p.username)}${sub ? ' · ' + sub : ''}</small></div><span class="pbtns">${right}</span></div>`; };
  const inc = frIncoming(), out = frOutgoing(), fr = frFriends().map(r => ({ r, id: frOther(r), s: frOnStatus(frOther(r)) })).sort((a, b) => (b.s.on - a.s.on) || (prof(a.id).nickname < prof(b.id).nickname ? -1 : 1));
  const busyMe = NET.status === 'room' && !(ROOM.host && !ROOM.peer);
  return `<div class="onact"><span class="join"><input id="frName" maxlength="16" placeholder="对方的账号名" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn" id="frAddBtn">加好友</button></span>
    <button class="btn primary" id="frRoom"${busyMe ? ' disabled' : ''}>${ROOM.ch && ROOM.spar && ROOM.host ? '回到切磋房间' : '开切磋房间'}</button></div>
    <p class="hint">好友切磋不计战绩，房主可以选一局定胜负、三局两胜或五局三胜。你的账号名是 <b>${esc((ACC.profile || {}).username || '')}</b>，发给朋友让对方加你。</p>
    ${NET.fr.err ? `<p class="hint err">好友读取失败：${esc(NET.fr.err)}</p>` : ''}
    ${inc.length ? `<h3>好友请求</h3><div class="plist fr">${inc.map(r => row(r.requester, `<button class="btn" data-frno="${r.id}">拒绝</button><button class="btn primary" data-frok="${r.id}">同意</button>`, '想加你为好友')).join('')}</div>` : ''}
    <h3>我的好友 <small class="mute">${fr.length ? `${fr.filter(x => x.s.on).length} / ${fr.length} 在线` : ''}</small></h3>
    <div class="plist fr">${fr.length ? fr.map(({ r, id, s }) => row(id,
      (s.join ? `<button class="btn primary" data-frjoin="${esc(s.join)}" data-frhost="${esc(id)}" data-frroom="${esc(s.m.roomId)}"${busyMe ? ' disabled' : ''}>加入</button>` : s.on && s.m.status !== 'room' ? `<button class="btn primary" data-frinv="${esc(id)}"${busyMe ? ' disabled' : ''}>邀请切磋</button>` : '') + `<button class="btn ghost" data-frdel="${r.id}" title="删除好友">删除</button>`,
      `<i class="dot${s.on ? ' on' : ''}"></i>${s.t}`)).join('') : '<p class="hint">还没有好友。输入对方的账号名就能加。</p>'}</div>
    ${out.length ? `<h3>等待对方同意</h3><div class="plist">${out.map(r => row(r.addressee, `<button class="btn ghost" data-frdel="${r.id}">撤回</button>`, '已发送请求')).join('')}</div>` : ''}`;
}
/* 房间里等对手时：列出在线好友，一键邀请 */
function frRoomInviteHTML() {
  if (ACC.state !== 'in' || !NET.fr.loaded) return '';
  const on = frFriends().map(r => frOther(r)).map(id => ({ id, s: frOnStatus(id), p: NET.fr.prof[id] })).filter(x => x.s.on && x.s.m.status !== 'room' && x.p);
  return on.length ? `<h4>邀请在线好友</h4><div class="plist small">${on.map(x => `<div class="prow">${avHTML(x.p.avatar)}<div><b>${esc(x.p.nickname)}</b><small>${x.s.t}</small></div><button class="btn primary" data-frinv="${esc(x.id)}">邀请</button></div>`).join('')}</div>` : '<p class="hint">没有在线好友可邀请。</p>';
}
function roundsHTML() {
  const opts = [[1, '一局定胜负'], [2, '三局两胜'], [3, '五局三胜']];
  return opts.map(([v, n]) => `<button class="chip" data-rounds="${v}" aria-pressed="${ROOM.rounds === v}"${ROOM.host ? '' : ' disabled'}>${n}</button>`).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ontab) { if (b.dataset.ontab === NET.tab) return; const t = b.dataset.ontab; fxSwap($('#onBody'), () => { NET.tab = t; if (NET.tab === 'friends') frLoad(); buildOnline(); }, t === 'friends' ? 1 : -1); return; }
  if (b.id === 'frAddBtn') { frAdd(($('#frName') || {}).value); return; }
  if (b.dataset.frok) { frAccept(+b.dataset.frok); return; }
  if (b.dataset.frno) { frRemove(+b.dataset.frno, true); return; }
  if (b.dataset.frdel) { const r = NET.fr.rows.find(x => x.id === +b.dataset.frdel); const p = r && NET.fr.prof[frOther(r)]; if (r && r.status === 'accepted' && !confirm(`删除好友 ${p ? p.nickname : ''}？`)) return; frRemove(+b.dataset.frdel); return; }
  if (b.dataset.frinv) { sendRoomInvite(b.dataset.frinv, true); return; }
  if (b.dataset.frjoin) { if (/^\d{4}$/.test(b.dataset.frjoin) && GAME_UUID.test(b.dataset.frroom)) roomJoin(b.dataset.frjoin, false, { peer: b.dataset.frhost, room: b.dataset.frroom }); return; }
  if (b.id === 'frRoom') { if (ROOM.ch && ROOM.host && ROOM.spar) { go('PG_SELECT'); return; } roomJoin(null, true, { spar: true }); return; }
  if (b.dataset.rounds && ROOM.host) { ROOM.rounds = +b.dataset.rounds; ROOM.ready = [false, false]; roomSend('sel', { sel: mySelection() }); buildSelect(); return; }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target?.id === 'frName') { e.preventDefault(); frAdd(e.target.value); }
  if (e.target?.id === 'onCode' && !$('#onJoin').disabled) { e.preventDefault(); joinByCode(); }
});
function netLeaveAll() { roomLeave(true); lobbyLeave(); hideInvite(); NET.fr = { rows: [], prof: {}, loaded: false, busy: false }; frBadge(); }

