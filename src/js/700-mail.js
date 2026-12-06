/* ---------- 邮箱：本机信件 + 联网信件 ---------- */
var MAILS = { list: [], bonus: 0 };   // var：链印统计 evSeals 在启动早期就会读它
try { MAILS = Object.assign(MAILS, JSON.parse(localStorage.getItem(MAIL_KEY) || '{}')); } catch (e) { /* 坏数据就当空信箱 */ }
const mailSave = () => { try { localStorage.setItem(MAIL_KEY, JSON.stringify(MAILS)); } catch (e) { /* 存不了就算了 */ } };
const MAILNET = { rows: [], ok: null, uid: null, loading: false, tab: 'in', open: null, friends: [] };
function mailAddLocal(m) {
  if (MAILS.list.some(x => x.id === m.id)) return;
  MAILS.list.unshift({ ...m, t: Date.now(), read: false, claimed: false }); MAILS.list = MAILS.list.slice(0, 60); mailSave();
  toast(`收到一封信：「${m.title}」`);
}
function mailWelcome() {
  mailAddLocal({ id: 'welcome', from: '断链', title: '欢迎来到缚州', body: '这是你的信箱。剧情里的人会给你写信，信里附的链印能解锁标题页的配色。登录账户后，还能和好友互相寄信，也会收到官方的消息。每次更新的要点，在「公告」里。', gift: { seals: 1 } });
}
const mailUnread = () => MAILS.list.filter(m => !m.read).length + MAILNET.rows.filter(m => !m.read_at).length;
function mailBadge() { const b = $('#mailBadge'); if (!b) return; const n = mailUnread(); b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
async function mailFetch() {
  const uid = ACC.user?.id;
  if (!uid || !ACC.sb || ACC.state !== 'in') { MAILNET.rows = []; MAILNET.uid = null; MAILNET.ok = null; mailBadge(); return; }
  if (MAILNET.loading) return; MAILNET.loading = true;
  try {
    const { data, error } = await ACC.sb.from('mail').select('id,kind,sender,recipient,sender_nick,subject,body,created_at,read_at').eq('recipient', uid).order('created_at', { ascending: false }).limit(60);
    if (ACC.user?.id !== uid) return;
    if (error) { MAILNET.ok = false; MAILNET.rows = []; } else { MAILNET.ok = true; MAILNET.rows = data || []; MAILNET.uid = uid; }
  } catch (e) { MAILNET.ok = false; }
  finally { MAILNET.loading = false; mailBadge(); if (G.page === 'PG_MAIL') buildMail(); }
}
const mailTime = t => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function buildMail() {
  const tab = MAILNET.tab, me = MAILNET.uid;
  $$('#mailTabs [data-mtab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mtab === tab)));
  $('#mailTabs [data-mtab=write]').hidden = !(ACC.state === 'in' && MAILNET.ok);
  const B = $('#mailBody');
  if (tab === 'notes') { B.innerHTML = notesHTML(); return; }
  if (tab === 'write') { mailWriteForm(B); return; }
  const net = MAILNET.rows.map(m => ({ net: true, id: 'n' + m.id, rid: m.id, from: m.kind === 'system' ? '断链官方' : m.sender_nick || '好友', title: m.subject, body: m.body, t: Date.parse(m.created_at), read: !!m.read_at, kind: m.kind }));
  const all = [...MAILS.list, ...net].sort((a, b) => b.t - a.t);
  const status = ACC.state !== 'in' ? '<p class="hint">登录账户后，可以收到好友和官方的信件。</p>' : MAILNET.ok === false ? '<p class="hint">联网信件暂时用不了（服务还没开通或网络不通），本机信件照常可用。</p>' : '';
  B.innerHTML = status + (all.length ? `<ul class="mlist">${all.map(m => {
    const open = MAILNET.open === m.id, gift = m.gift && m.gift.seals;
    return `<li class="${m.read ? '' : 'unread'}${open ? ' open' : ''}"><button type="button" class="mhead" data-mopen="${esc(m.id)}"><b>${esc(m.from || '（无寄信人）')}</b><span>${esc(m.title)}</span><time>${mailTime(m.t)}</time>${gift ? `<em>${m.claimed ? '已领' : '链印 ×' + gift}</em>` : ''}</button>
      ${open ? `<div class="mbody"><p>${esc(m.body)}</p><div class="actions">${gift && !m.claimed ? `<button class="btn primary" data-mclaim="${esc(m.id)}">领取链印 ×${gift}</button>` : ''}${m.net ? `<button class="btn" data-mdel="${m.rid}">删除</button>` : ''}${m.net && m.kind === 'friend' ? `<button class="btn" data-mreply="${esc(m.from)}">回信</button>` : ''}</div></div>` : ''}</li>`;
  }).join('')}</ul>` : '<p class="hint">信箱是空的。</p>');
}
async function mailOpen(id) {
  MAILNET.open = MAILNET.open === id ? null : id;
  const loc = MAILS.list.find(m => m.id === id);
  if (loc && !loc.read) { loc.read = true; mailSave(); }
  const net = id.startsWith('n') && MAILNET.rows.find(m => 'n' + m.id === id);
  if (net && !net.read_at) { net.read_at = new Date().toISOString(); ACC.sb.rpc('mail_read', { p_id: net.id }).then(() => {}, () => {}); }
  mailBadge(); buildMail();
}
function mailClaim(id) {
  const m = MAILS.list.find(x => x.id === id); if (!m || m.claimed || !m.gift) return;
  const before = evSeals(); m.claimed = true; m.read = true; MAILS.bonus = (MAILS.bonus || 0) + (m.gift.seals || 0); mailSave();
  const after = evSeals(), themes = THEMES.filter(t => before < t.need && after >= t.need);
  toast(`链印 ${before} → ${after}${themes.length ? '　解锁配色「' + themes.map(t => t.name).join('、') + '」' : ''}`);
  buildMail(); mailBadge();
}
async function mailDelete(rid) {
  const { error } = await ACC.sb.from('mail').delete().eq('id', rid);
  if (error) { toast('删除失败，请稍后再试'); return; }
  MAILNET.rows = MAILNET.rows.filter(m => m.id !== rid); MAILNET.open = null; buildMail(); mailBadge();
}
async function mailFriends() {
  const uid = ACC.user?.id; if (!uid) return [];
  const { data } = await ACC.sb.from('friendships').select('requester,addressee,status').eq('status', 'accepted');
  const ids = (data || []).map(f => f.requester === uid ? f.addressee : f.requester);
  if (!ids.length) return [];
  const { data: ps } = await ACC.sb.from('profiles').select('id,nickname').in('id', ids);
  return (ps || []).map(p => ({ id: p.id, nick: p.nickname }));
}
async function mailWriteForm(B, to) {
  B.innerHTML = '<p class="hint">正在读取好友列表…</p>';
  const fr = MAILNET.friends = await mailFriends();
  if (MAILNET.tab !== 'write') return;
  if (!fr.length) { B.innerHTML = '<p class="hint">还没有好友。在「联机对战 → 好友」里加好友后，就能互相写信。</p>'; return; }
  B.innerHTML = `<form class="form mform" id="mailForm"><label><span>寄给</span><select name="to">${fr.map(f => `<option value="${f.id}"${to && f.nick === to ? ' selected' : ''}>${esc(f.nick)}</option>`).join('')}</select></label>
    <label><span>标题</span><input name="s" maxlength="30" required placeholder="最多 30 字"></label>
    <label><span>正文</span><textarea name="b" maxlength="300" rows="5" required placeholder="最多 300 字"></textarea></label>
    <p class="err" id="mailErr"></p><div class="actions"><button class="btn primary" type="submit">寄出</button></div></form>`;
}
async function mailSend(form) {
  const to = form.to.value, s = form.s.value.trim(), b = form.b.value.trim(), err = $('#mailErr');
  if (!s || !b) { err.textContent = '标题和正文都要写。'; return; }
  const btn = form.querySelector('[type=submit]'); btn.disabled = true; err.textContent = '';
  try {
    const { error } = await ACC.sb.rpc('mail_send', { p_to: to, p_subject: s, p_body: b });
    if (error) { err.textContent = /rate|limit/.test(error.message) ? '寄得太快了，歇一会儿再寄。' : /friend/.test(error.message) ? '只能给好友寄信。' : /full/.test(error.message) ? '对方的信箱满了。' : '寄信失败，请稍后再试。'; return; }
    toast('信已寄出'); MAILNET.tab = 'in'; await mailFetch(); buildMail();
  } finally { btn.disabled = false; }
}
$('#PG_MAIL').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.mtab) { MAILNET.tab = t.dataset.mtab; MAILNET.open = null; buildMail(); }
  else if (t.dataset.mopen) mailOpen(t.dataset.mopen);
  else if (t.dataset.mclaim) mailClaim(t.dataset.mclaim);
  else if (t.dataset.mdel) mailDelete(+t.dataset.mdel);
  else if (t.dataset.mreply) { MAILNET.tab = 'write'; buildMail(); mailWriteForm($('#mailBody'), t.dataset.mreply); }
  else if (t.dataset.note) { t.closest('li').classList.toggle('open'); }
});
$('#PG_MAIL').addEventListener('submit', e => { if (e.target.id === 'mailForm') { e.preventDefault(); mailSend(e.target); } });
function goMail(tab) { MAILNET.tab = tab || 'in'; MAILNET.open = null; go('PG_MAIL'); }

