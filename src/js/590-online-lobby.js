/* ============================================================
   联机：大厅（在线玩家、快速匹配、邀请）· 房间 · 帧同步对战
   ============================================================ */
const NET = { lobby: null, members: [], status: 'idle', invite: null, invitePoll: 0, readingInvites: false, queue: null, leaving: null };
const ROOM = { ch: null, code: '', host: false, peer: null, ready: [false, false], rtt: [], pulse: 0, joinedAt: 0, spar: false, rounds: 2 };
const ONLINE_PROTOCOL = 36;   // 36：闪避途中按的招保留到能出手。   // 35：走位与闪避手势隔离，连击预输入。   // 34：同版战斗补丁（定点特技、拆招断钩、藏锋取消与落款锁点）。   // 33：三位角色的落点、链距、湿墨。   // 32（v7.1）：衍、缚、篆的方向普攻。31（v7.0）：新角色缚、篆，雷蓄满 72 → 60 帧（数据库接受 20–60，见 20261210000000_v70_protocol_fu_zhuan.sql）。30：两种擂台纵深都加倍（经典 200、大决斗场 400；数据库接受 20–30，下一次改对战规则要先放宽数据库的协议范围）。29：跑步（按住方向跑起来、转身跑、冲刺接跑）、大决斗场纵深加倍。28：衍的普通攻击改成太极八法（四段轻击、云手化劲、搬拦捶拦）。27：衍重做（顺 / 逆盘、萤火流光、土河车、天机变、八门搬运、地龙游、乱金柝、时痕）。26：新英雄衍（九宫局、移步、回溯、乱金拆）。25：岳的专属键 = 崩山投；装填 / 散热按住方向不取消。24：傀、澜、弦调数值（双方要同一套数值）。23：傀缠丝（换手、傀儡、缠丝引爆）。22：隼踏风（跳跃、空中招、对空）。21：专属键与磐举盾。20（v4.0）：移动加减速、闪避键、大决斗场、新角色；开局带后台配置快照
// 位 4 在协议 20 起是闪避键（旧版的跳跃位）；位 5 在协议 21 起是专属键（旧版的防御位）。
const KEYS12 = ['left', 'right', 'up', 'down', 'ev', 'sig', 'l', 'h', 's', 'brk', 'fin', 'ast'];
const encIn = r => { let b = 0; KEYS12.forEach((k, i) => { if (!k) return; if (r.held[k]) b |= 1 << i; if (r.pressed[k]) b |= 1 << (i + 12); }); return b; };
const decIn = b => { const r = { held: {}, pressed: {} }; KEYS12.forEach((k, i) => { if (!k) return; r.held[k] = !!(b & (1 << i)); r.pressed[k] = !!(b & (1 << (i + 12))); }); return r; };
const LS_REJOIN_MS = 20000, LS_SEND_MS = 1000 / 15, LS_BATCH = 32, LS_CHUNK = 256, LS_MAX_FRAME = 432000;
const LS_STEP_MS = 1000 / 60, LS_INPUT_RESERVE = 4;
const LS_RTC_MS = 1000 / 30, LS_RELAY_IDLE_MS = 500, LS_D_MIN = 2, LS_SLACK_MS = 500;
// 直连打洞用的 STUN：国内（小米、芒果 TV）+ 海外（Cloudflare、Google）。以后有 TURN 服务器可以加在这里。
const RTC_ICE = [{ urls: ['stun:stun.miwifi.com:3478', 'stun:stun.hitv.com:3478'] }, { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const GAME_UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let LS = { on: false, me: 0 };
const myInfo = () => { const p = ACC.profile || {}, s = cloudStats(); return { uid: ACC.user.id, nick: p.nickname || '玩家', avatar: p.avatar || 'CH_JIN', title: titleOf(p), wins: s.onW, games: s.onG, rating: p.rating ?? 1000 }; };
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

function lobbyJoin() {
  if (NET.lobby || ACC.state !== 'in') return;
  const uid = ACC.user.id;
  const ch = ACC.sb.channel('duanlian-lobby-v' + ONLINE_PROTOCOL, { config: { presence: { key: uid }, broadcast: { self: false } } });
  NET.lobby = ch;
  ch.on('presence', { event: 'sync' }, () => {
    if (NET.lobby !== ch) return;
    NET.members = Object.values(ch.presenceState()).map(a => a[a.length - 1]).filter(m => m?.uid);
    if (G.page === 'PG_ONLINE') (NET.tab === 'friends' ? renderFriends() : renderPlayers());
    else if (G.page === 'PG_SELECT' && G.mode === 'online' && !ROOM.peer && $('#frInvList')) $('#frInvList').innerHTML = frRoomInviteHTML();
  }).on('broadcast', { event: 'invite' }, ({ payload: p }) => {
    if (p?.to === uid) lobbyInvites();
  }).on('broadcast', { event: 'fr' }, ({ payload: p }) => {
    if (p?.to === uid) frNotify(p.from, 'fr');
  }).on('broadcast', { event: 'fra' }, ({ payload: p }) => {
    if (p?.to === uid) frNotify(p.from, 'fra');
  }).on('broadcast', { event: 'frd' }, ({ payload: p }) => {
    if (p?.to === uid) frLoad();
  }).subscribe(st => {
    if (NET.lobby !== ch) return;
    if (st === 'SUBSCRIBED') { lobbyTrack(); frLoad(); lobbyInvites(); }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { const el = $('#onState'); if (el) el.textContent = '连接大厅失败，正在重试…'; }
  });
  NET.invitePoll = setInterval(lobbyInvites, 5000);
}
function lobbyTrack() {
  if (!NET.lobby || !ACC.user) return;
  const open = !!(ROOM.ch && ROOM.host && !ROOM.member && !ROOM.match?.pair);
  NET.lobby.track({ ...myInfo(), status: NET.status, room: open ? ROOM.code : '', roomId: open ? ROOM.id : null, open, spar: open && ROOM.spar }).catch(() => {});
}
function lobbySend(event, payload) { if (NET.lobby) NET.lobby.send({ type: 'broadcast', event, payload: { ...payload, from: ACC.user?.id } }).catch(() => {}); }
function lobbySetStatus(status) {
  if (NET.status === status) return;
  NET.status = status; lobbyTrack();
  if (G.page === 'PG_ONLINE') buildOnline();
}
function lobbyLeave() {
  queueStop(); clearInterval(NET.invitePoll);
  const ch = NET.lobby; NET.lobby = null; NET.members = []; NET.status = 'idle';
  if (ch) ACC.sb.removeChannel(ch);
}
function queueStart() {
  if (NET.leaving || NET.queue || ACC.state !== 'in') return;
  const q = { uid: ACC.user.id, timer: 0, request: backendCall('mm_join', { p_protocol: ONLINE_PROTOCOL }) };
  NET.queue = q; lobbySetStatus('queue');
  q.request.then(() => queuePoll(q)).catch(e => queueError(q, e));
}
function queueStop() {
  const q = NET.queue;
  if (!q) return;
  NET.queue = null; clearTimeout(q.timer); lobbySetStatus('idle');
  NET.leaving = q.request.catch(() => {}).then(() => {
    if (ACC.user?.id === q.uid) return backendCall('mm_leave');
  }).catch(() => {}).finally(() => { NET.leaving = null; });
}
function queueError(q, e) {
  if (NET.queue !== q) return;
  queueStop(); toast('匹配已结束：' + errCN(e));
}
async function queuePoll(q) {
  if (NET.queue !== q) return;
  try {
    q.request = backendCall('mm_poll', { p_protocol: ONLINE_PROTOCOL });
    const data = await q.request;
    if (NET.queue !== q) return;
    if (data.status === 'matched') {
      queueStop();
      roomJoin(data.code, data.host, { pair: data.pair, peer: data.peer }); return;
    }
    if (data.status === 'idle') throw new Error('排队已超时，请重新匹配');
    q.timer = setTimeout(() => queuePoll(q), 1600);
  } catch (e) { queueError(q, e); }
}
function modal(html) { const el = $('#modal'); if (!el) return; el.innerHTML = `<div class="ibox">${html}</div>`; el.hidden = false; const b = el.querySelector('.primary'); b && b.focus({ preventScroll: true }); }
function modalClose() { const el = $('#modal'); if (el) el.hidden = true; }
/* 公告（v3.8）：管理后台发布，标题页弹一次；看过的记在本机 */
async function annLoad() {
  if (!ACC.sb) return;
  try {
    const { data, error } = await ACC.sb.from('announcements').select('id,body,level').order('id', { ascending: false }).limit(5);
    if (error || !data) return;
    let seen = []; try { seen = JSON.parse(localStorage.getItem('dl-ann-seen') || '[]'); } catch (e) { /* 坏数据就当没看过 */ }
    const a = data.find(x => !seen.includes(x.id)); if (!a) return;
    const show = () => {
      if (G.page !== 'PG_TITLE' || !$('#modal') || !$('#modal').hidden) return setTimeout(show, 3000);
      modal(`<div><b>${a.level === 'warn' ? '⚠ 重要公告' : '公告'}</b><p style="white-space:pre-wrap">${esc(a.body)}</p></div><div class="ibtn"><button class="btn primary" id="annOk" data-ann="${a.id}">知道了</button></div>`);
    };
    show();
  } catch (e) { /* 公告失败不影响游戏 */ }
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#annOk'); if (!b) return;
  let seen = []; try { seen = JSON.parse(localStorage.getItem('dl-ann-seen') || '[]'); } catch (x) { /* ignore */ }
  seen.push(+b.dataset.ann); try { localStorage.setItem('dl-ann-seen', JSON.stringify(seen.slice(-30))); } catch (x) { /* ignore */ }
  modalClose(); annLoad();
});
async function lobbyInvites() {
  if (NET.readingInvites || ACC.state !== 'in' || NET.status === 'room'
      || !['PG_TITLE', 'PG_ACCOUNT', 'PG_ONLINE', 'PG_RESULT'].includes(G.page)) return;
  const uid = ACC.user.id;
  NET.readingInvites = true;
  try {
    const invites = await backendCall('room_invites', { p_protocol: ONLINE_PROTOCOL });
    if (ACC.user?.id !== uid || NET.status === 'room' || !['PG_TITLE', 'PG_ACCOUNT', 'PG_ONLINE', 'PG_RESULT'].includes(G.page)) return;
    const active = invites.find(row => row.id === NET.invite?.id);
    if (active) { NET.invite = active; return; }
    hideInvite();
    if (invites.length) { NET.invite = invites[0]; showInvite(); }
  } catch (e) { /* Retry on the next poll or lobby notification. */ }
  finally { NET.readingInvites = false; }
}
function showInvite() {
  const p = NET.invite; if (!p) return;
  const title = titleOf(p);
  modal(`${avHTML(p.avatar, 'lg')}<div><b>${esc(p.nick)}</b>${title ? `<span class="ptitle">${esc(title)}</span>` : ''}<p>${p.spar ? '邀请你好友切磋（不计战绩）' : '邀请你联机对战'}</p></div>
    <div class="ibtn"><button class="btn" id="invNo">拒绝</button><button class="btn primary" id="invYes">接受</button></div>`);
  SFX.play('ui');
}
function hideInvite() { if (NET.invite) modalClose(); NET.invite = null; }
async function sendRoomInvite(uid, spar = false) {
  const to = NET.members.find(m => m.uid === uid);
  if (!to || to.status === 'room') { toast('对方暂时无法接受邀请'); return; }
  if (ROOM.ch && (!ROOM.host || ROOM.peer)) { toast('房间已经有对手了'); return; }
  if (!ROOM.ch && !await roomJoin(null, true, { spar })) return;
  try {
    const sent = await backendCall('room_invite', { p_room: ROOM.id, p_guest: uid });
    if (!sent) { toast('无法邀请，对方可能已经加入或好友关系已变化'); return; }
    lobbySend('invite', { to: uid }); toast(`已邀请 ${to.nick}，邀请 45 秒内有效`);
  } catch (e) { toast('邀请失败：' + errCN(e)); }
}
function lsAskQuit() {
  modal('<div><b>离开这场联机对战？</b><p>现在离开会结束本场。</p></div><div class="ibtn"><button class="btn" id="quitNo">继续对战</button><button class="btn primary" id="quitYes">认输离开</button></div>');
}
function lsQuit() {
  if (!LS.on) return;
  LS.quit = true;
  lsForfeit(1 - LS.me);
}

