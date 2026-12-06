/* ---------- v4.6 扫码购买：作者的收款码 + 订单号备注 ----------
   个人收款码不会通知服务器：玩家付款后点「我已付款」。v5.7 起服务器当场把订单审一遍（20261208000000_pay_auto.sql），对得上就发货、寄到账信，
   订单直接变成 paid；审不过（或作者关了自动审批）的照旧等管理员在后台「订单」页核对账单再确认。
   表和函数见 supabase/migrations/20261203000000_qrpay.sql；表还没建时这里全部不显示，商城照旧。
   v5.8 先选商品再选付款方式：商品上的「购买」（data-qrpick）点开后，商品下面出现微信 / 支付宝（.qpick）；点哪个就下单（或沿用这件商品没付的订单）并弹出收款码。
   收款码弹窗倒计时：限时来自 pay_order_create 返回的 limit_s（20261209000000_pay_limit.sql，后台站长能改，旧服务器按 10 分钟显示）。
   每次出码服务器都把下单时间改成现在；超时才点「我已付款」的不自动发货，留给管理员核对。PAY.due = { id, at } 是这次出码的截止时间（本机时钟）。 */
const PAY = { codes: [], orders: [], ok: false, busy: false, cur: null, due: null, tick: 0, limitS: 600, auto: null };
const PAY_CHN = { wechat: '微信支付', alipay: '支付宝' };   // 付款方式按钮上的字
const PAY_CH = { wechat: '微信', alipay: '支付宝' };
const PAY_ST = { open: '待付款', paid: '已到账', rejected: '未确认', cancelled: '已取消' };
const payMoney = n => '¥' + String(Math.round(+n * 100) / 100);   // 6 → ¥6，9.6 → ¥9.6，12.35 → ¥12.35
/* v4.7 限时优惠：sale_cny 有值且没过 sale_until（为空 = 不限时）就按优惠价；服务器下单时按同样规则算金额 */
const paySale = item => !!item && item.sale_cny != null && (!item.sale_until || new Date(item.sale_until).getTime() > Date.now());
const payPrice = item => !item ? null : paySale(item) ? +item.sale_cny : item.price_cny != null ? +item.price_cny : null;
function payLeft(item) {
  if (!paySale(item) || !item.sale_until) return paySale(item) ? '限时优惠' : '';
  const h = Math.max(0, (new Date(item.sale_until).getTime() - Date.now()) / 36e5);
  return '限时优惠 · 剩 ' + (h >= 48 ? Math.floor(h / 24) + ' 天' : h >= 1 ? Math.floor(h) + ' 小时' : Math.max(1, Math.ceil(h * 60)) + ' 分钟');
}
const payPriceHTML = item => paySale(item) && item.price_cny != null && +item.price_cny !== payPrice(item) ? '<s class="qold">' + payMoney(item.price_cny) + '</s> ' + payMoney(payPrice(item)) : payMoney(payPrice(item));
async function payLoad() {
  if (!ACC.sb) return;
  try {
    const { data, error } = await ACC.sb.from('pay_codes').select('channel,amount');
    PAY.ok = !error; PAY.codes = error ? [] : (data || []);
    if (ACC.state === 'in' && PAY.ok) {
      const r = await ACC.sb.from('pay_orders').select('id,code,item_id,amount,channel,status,claimed_at,reason,created_at').order('created_at', { ascending: false }).limit(20);
      PAY.orders = r.error ? [] : (r.data || []);
    } else PAY.orders = [];
  } catch { PAY.ok = false; PAY.codes = []; PAY.orders = []; }
}
/* 能用的渠道：有这个金额的固定码，或这个渠道的通用码（amount 为空，玩家扫码后自己输金额） */
const payChannels = item => { const p = payPrice(item); return p == null ? [] : [...new Set(PAY.codes.filter(c => c.amount == null || +c.amount === p).map(c => c.channel))]; };
const payOpenOrder = id => PAY.orders.find(o => o.item_id === id && o.status === 'open');
/* 商品卡上的按钮：已拥有不显示；有对应金额的收款码才显示 */
function payButton(item) {
  if (!PAY.ok || !item || SHOP.owned.has(item.id) || !payChannels(item).length) return '';
  const tag = paySale(item) ? '<small class="qsale">' + payLeft(item) + '</small>' : '';
  if (ACC.state !== 'in') return tag + '<button class="btn" data-go="PG_ACCOUNT">登录后扫码购买 ' + payPriceHTML(item) + '</button>';
  const o = payOpenOrder(item.id);
  if (o && o.claimed_at) return tag + '<button class="btn primary" data-qropen="' + o.id + '">等待确认 · 订单 ' + o.code + '</button>';
  const on = SHOP.pick === item.id;
  return tag + '<button class="btn qpickbtn' + (on ? '' : ' primary') + '" data-qrpick="' + esc(item.id) + '" aria-expanded="' + on + '">' + (o ? '继续付款 · 订单 ' + o.code : '购买 ' + payPriceHTML(item)) + '</button>' +
    (on ? '<div class="qpick" role="group" aria-label="选择付款方式 · ' + esc(item.name) + '"><small>选择付款方式</small>' +
      ['wechat', 'alipay'].filter(c => payChannels(item).includes(c)).map(c => '<button class="btn primary qch qch-' + c + '" data-qrch="' + c + '" data-qritem="' + esc(item.id) + '">' + PAY_CHN[c] + '</button>').join('') + '</div>' : '');
}
/* 点「购买」（或整张称号卡）：展开 / 收起这件商品下面的付款方式，一次只展开一件 */
function payPick(id) {
  if (PAY.busy) return;
  SHOP.pick = SHOP.pick === id ? '' : id;
  buildShop();
  const row = SHOP.pick && $('#shopBody .qpick');
  if (row) { row.scrollIntoView({ block: 'nearest' }); row.querySelector('button')?.focus({ preventScroll: true }); }
  else $(`#shopBody [data-qrpick="${id}"]`)?.focus({ preventScroll: true });
}
function payOrdersHTML() {
  if (!PAY.ok || ACC.state !== 'in' || !PAY.orders.length) return '';
  const name = id => (SHOP.items.find(i => i.id === id) || {}).name || id;
  return '<h3>我的订单</h3><ul class="qorders">' + PAY.orders.map(o => {
    const st = o.status === 'open' && o.claimed_at ? '等待确认' : PAY_ST[o.status];
    const act = o.status === 'open' ? '<button class="btn" data-qropen="' + o.id + '">' + (o.claimed_at ? '查看' : '去付款') + '</button>' + (o.claimed_at ? '' : '<button class="btn" data-qrcancel="' + o.id + '">取消</button>') : '';
    return '<li class="q-' + o.status + (o.claimed_at ? ' claimed' : '') + '"><b>' + o.code + '</b><span>' + esc(name(o.item_id)) + '</span><span>' + payMoney(o.amount) + ' · ' + PAY_CH[o.channel] + '</span><em>' + st + '</em>' +
      (o.status === 'rejected' && o.reason ? '<small>' + esc(o.reason) + '</small>' : '') + '<span class="qact">' + act + '</span></li>';
  }).join('') + '</ul>';
}
const payErr = e => { const m = (e && e.message) || ''; return /already_owned/.test(m) ? '你已经拥有这件商品了。' : /no_code/.test(m) ? '这个价格还没有可用的收款码。' : /too_many_open/.test(m) ? '未完成的订单太多了，先付完或取消几张。' : /rate|limit/.test(m) ? '操作太快了，歇一会儿再试。' : /not_cancellable/.test(m) ? '已经点过「我已付款」的订单不能取消，请等管理员处理。' : '出了点问题，请稍后再试。'; };
async function payCreate(item, ch) {
  if (!item || PAY.busy) return;
  PAY.busy = true;
  try {
    const { data, error } = await ACC.sb.rpc('pay_order_create', { p_item: item.id, p_channel: ch });
    if (error) { modalClose(); toast(payErr(error)); return; }
    SHOP.pick = '';   // 选好了付款方式：商品下面的选项收起来
    PAY.limitS = +data.limit_s > 0 ? +data.limit_s : 600; PAY.auto = data.auto ?? null;
    PAY.due = data.claimed_at ? null : { id: data.id, at: Date.now() + PAY.limitS * 1000 };
    await payLoad(); await payShow(data.id);
  } finally { PAY.busy = false; if (G.page === 'PG_SHOP') buildShop(); }
}
/* 「我的订单」里点「去付款」：没点过「我已付款」的按原来的付款方式重新出码（重新计时）；点过的只看订单 */
function payOpen(id) {
  const o = PAY.orders.find(x => x.id === +id); if (!o) return;
  if (o.status === 'open' && !o.claimed_at) payCreate(SHOP.items.find(i => i.id === o.item_id) || { id: o.item_id }, o.channel);
  else payShow(id);
}
const payClock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const payLimitText = () => PAY.limitS >= 60 ? Math.round(PAY.limitS / 60) + ' 分钟' : PAY.limitS + ' 秒';
function payTick() {
  const el = $('#qrLeft');
  if (!el || $('#modal').hidden || !PAY.due) { clearInterval(PAY.tick); PAY.tick = 0; return; }
  const left = Math.max(0, Math.ceil((PAY.due.at - Date.now()) / 1000));
  el.textContent = payClock(left);
  const bar = $('#qrBar'); if (bar) bar.style.width = Math.min(100, left / PAY.limitS * 100) + '%';
  el.closest('.qtimer')?.classList.toggle('low', left <= 60);
  if (!left) { clearInterval(PAY.tick); PAY.tick = 0; payExpired(PAY.due.id); }
}
/* 倒计时到了：收起收款码。没付的「重新付款」（同一个订单号重新出码、重新计时），付过的「我已付过」（留给管理员核对） */
function payExpired(id) {
  const o = PAY.orders.find(x => x.id === +id); if (!o || o.status !== 'open' || o.claimed_at) return;
  const item = SHOP.items.find(i => i.id === o.item_id) || { name: o.item_id }, ch = PAY_CH[o.channel], note = ($('#qrNote') || {}).value || '';
  PAY.cur = o.id; PAY.due = null;
  modal('<div class="qrpay qexpired"><b>付款超时 · ' + esc(item.name) + '</b><p class="qamt">' + payMoney(o.amount) + ' · ' + ch + '　订单号 <b class="qcode">' + o.code + '</b></p>' +
    '<p class="qlate">已经过了 ' + payLimitText() + '，收款码先收起来了。</p>' +
    '<ul class="qhow"><li><b>还没付款</b>：点「重新付款」，用同一个订单号重新出码、重新计时。</li><li><b>已经付过了</b>：点「我已付过」，管理员核对账单后到账，会发邮件告诉你。</li></ul>' +
    '<label class="qnote">付款人昵称（选填，方便对账）<input id="qrNote" maxlength="40" value="' + esc(note) + '" placeholder="' + ch + '里显示的名字"></label></div>' +
    '<div class="ibtn"><button class="btn" data-qrlater>关闭</button><button class="btn" data-qrclaim="' + o.id + '">我已付过</button><button class="btn primary" data-qrch="' + o.channel + '" data-qritem="' + esc(o.item_id) + '">重新付款</button></div>');
}
/* 订单页：收款码、金额、订单号、怎么付 */
async function payShow(id) {
  const o = PAY.orders.find(x => x.id === +id); if (!o) return;
  const item = SHOP.items.find(i => i.id === o.item_id) || { name: o.item_id }, ch = PAY_CH[o.channel];
  if (o.status === 'paid') {   // v5.7 自动审批：点完「我已付款」当场到账
    PAY.cur = null;
    modal('<div class="qrpay"><b>已到账 · ' + esc(item.name) + '</b><p class="qamt">' + payMoney(o.amount) + ' · ' + ch + '　订单号 <b class="qcode">' + o.code + '</b></p>' +
      '<p class="hint">「' + esc(item.name) + '」已经放进背包，邮箱里也有一封到账通知。谢谢支持！</p></div><div class="ibtn"><button class="btn primary" data-qrlater>关闭</button></div>');
    return;
  }
  let { data } = await ACC.sb.from('pay_codes').select('image').eq('channel', o.channel).eq('amount', o.amount).maybeSingle();
  const any = !data?.image;
  if (any) ({ data } = await ACC.sb.from('pay_codes').select('image').eq('channel', o.channel).is('amount', null).maybeSingle());
  PAY.cur = o.id;
  const img = data && data.image, due = !o.claimed_at && PAY.due && PAY.due.id === o.id ? PAY.due.at : 0;
  const left = due ? Math.max(0, Math.ceil((due - Date.now()) / 1000)) : 0;
  clearInterval(PAY.tick); PAY.tick = 0;
  modal('<div class="qrpay"><b>扫码购买 · ' + esc(item.name) + '</b>' +
    (img ? '<img class="qrimg" alt="' + ch + '收款码 ' + payMoney(o.amount) + '" src="' + img + '">' : '<p class="err">收款码暂时不可用，请稍后再来。</p>') +
    '<p class="qamt">' + payMoney(o.amount) + ' · ' + ch + '　订单号 <b class="qcode">' + o.code + '</b></p>' +
    (due ? '<p class="qtimer" role="timer" aria-label="付款剩余时间"><span>限时 ' + payLimitText() + ' · 还剩 <b id="qrLeft">' + payClock(left) + '</b></span><i class="qbar" aria-hidden="true"><i id="qrBar" style="width:' + Math.min(100, left / PAY.limitS * 100) + '%"></i></i></p>' : '') +
    (o.claimed_at ? '<p class="hint">你已经提交了「我已付款」，这一单要等管理员核对账单后发货，到账会给你发一封邮件（一般 24 小时内）。</p>' :
      '<ol><li>用' + ch + '扫上面的码付款，' + (any ? '<b>金额填 ' + payMoney(o.amount) + '</b>（一分不差，管理员按金额对账）' : '金额 ' + payMoney(o.amount)) + '。手机上先点「保存收款码」，再到' + ch + '「扫一扫」里从相册识别。</li><li>付款时点「添加备注」，填订单号 <b>' + o.code + '</b>，管理员靠它对账。</li><li>付完回来' + (due ? '，在倒计时结束前' : '') + '点「我已付款」。订单核对通过就到账，会给你发邮件。</li></ol>' +
      '<label class="qnote">付款人昵称（选填，方便对账）<input id="qrNote" maxlength="40" placeholder="' + ch + '里显示的名字"></label>') +
    '</div><div class="ibtn">' + (img ? '<a class="btn" download="断链收款码-' + o.code + '.png" href="' + img + '">保存收款码</a>' : '') +
    '<button class="btn" data-qrlater>' + (o.claimed_at ? '关闭' : '稍后再付') + '</button>' + (o.claimed_at ? '' : '<button class="btn primary" data-qrclaim="' + o.id + '">我已付款</button>') + '</div>');
  if (due) PAY.tick = setInterval(payTick, 1000);
}
async function payClaim(id) {
  const note = ($('#qrNote') || {}).value || '';
  const { error } = await ACC.sb.rpc('pay_order_claim', { p_id: +id, p_note: note });
  if (error) { toast(payErr(error)); return; }
  if (PAY.due && PAY.due.id === +id) PAY.due = null;
  await payLoad();
  const o = PAY.orders.find(x => x.id === +id), item = o && SHOP.items.find(i => i.id === o.item_id);
  if (o && o.status === 'paid') { await shopLoad(true); toast('已到账：「' + ((item && item.name) || o.item_id) + '」放进背包了'); }   // 服务器自动审批通过
  else toast('已提交，等管理员核对后到账');
  payShow(id);
  if (G.page === 'PG_SHOP') buildShop();
}
async function payCancel(id) {
  const { error } = await ACC.sb.rpc('pay_order_cancel', { p_id: +id });
  if (error) { toast(payErr(error)); return; }
  await payLoad(); toast('订单已取消'); if (G.page === 'PG_SHOP') buildShop();
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-qrpick],[data-qrch],[data-qropen],[data-qrclaim],[data-qrcancel],[data-qrlater],[data-pickcard]'); if (!t) return;
  if (t.dataset.pickcard && e.target.closest('button, a, input')) return;   // 卡里的按钮自己处理
  const d = t.dataset;
  if (d.qrpick || d.pickcard) payPick(d.qrpick || d.pickcard);
  else if (d.qrch) payCreate(SHOP.items.find(i => i.id === d.qritem) || { id: d.qritem }, d.qrch);
  else if (d.qropen) payOpen(d.qropen);
  else if (d.qrclaim) payClaim(d.qrclaim);
  else if (d.qrcancel) payCancel(d.qrcancel);
  else if ('qrlater' in d) { PAY.cur = null; PAY.due = null; modalClose(); }
});
async function shopUse(id) {
  if (!SHOP.owned.has(id) || !SHOP_BY[id] || SHOP.busy) return;
  SHOP.busy = true;
  try { await accSaveProfile({ title: id }); toast('已设为称号'); SFX.play('ui'); }
  catch { toast('换称号失败，稍后再试'); }
  finally { SHOP.busy = false; if (G.page === 'PG_SHOP') buildShop(); refreshGearPanels(); }
}
document.addEventListener('click', event => {
  const button = event.target.closest?.('[data-shopuse],[data-shop-portrait],[data-shop-refresh]');
  if (!button) return;
  const id = button.dataset.shopPortrait;
  if (id && (SHOP_PORTRAITS[id] || (id === 'CH_YAN' && yanShopItem()))) {
    const dialog = $('#shopPreview'), image = dialog.querySelector('img'), name = CHAR[id].name + ' · 角色立绘';
    $('#shopPreviewName').textContent = image.alt = name;
    image.src = id === 'CH_YAN' ? yanAssetURL('plate') : 'data:image/webp;base64,' + SHOP_PORTRAITS[id];
    dialog.showModal();
  } else if (button.dataset.shopuse) shopUse(button.dataset.shopuse);
  else if (button.hasAttribute('data-shop-refresh')) shopLoad(true);
});
function accUI() {
  if (ACC.sb && (ACC.state === 'in' || ACC.state === 'out')) {
    const uid = ACC.user?.id || null;
    if (SHOP.uid !== uid) { SHOP.uid = uid; shopLoad(true); }
    else if (!SHOP.loaded && !SHOP.msg) shopLoad();
  }   // 商城：目录登录前也要（别人的称号名），库存跟着账户换
  const chip = $('#accChip'); if (chip) {
    const p = ACC.profile;
    chip.innerHTML = ACC.state === 'in' && p ? `${avHTML(p.avatar)}<span>${esc(p.nickname)}</span>` : ACC.state === 'loading' ? '<span>账户连接中…</span>' : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.4-4 4.2-6 7.5-6s6.1 2 7.5 6"/></svg><span>${ACC.state === 'off' ? '账户' : '登录 / 注册'}</span>`;
  }
  refreshGearPanels();
  if (G.page === 'PG_ACCOUNT') buildAccount();
  if (G.page === 'PG_SETTINGS' && settingsTab === 'account') refreshSettingsAccount();
  if (G.page === 'PG_ONLINE') buildOnline();
  if (G.page === 'PG_TITLE') titleRec();   // 换账户后标题页战绩跟着换
}
function buildAccount() {
  const B = $('#accBody'), sub = $('#accSub'); if (!B) return;
  if (ACC.state === 'off') { sub.textContent = ''; B.innerHTML = `<p>账户服务还没开通：作者还没把 Supabase 项目信息填进游戏。</p><p class="hint">没开通时战绩和成就也会记在这台设备上，联机战绩由服务器确认。</p>${statsHTML()}`; return; }
  if (ACC.state === 'loading') { sub.textContent = ''; B.innerHTML = '<p>正在连接账户服务器…</p>'; return; }
  if (ACC.state === 'err') { sub.textContent = ''; B.innerHTML = `<p class="err">${esc(ACC.err)}</p><div class="actions" style="justify-content:flex-start"><button class="btn primary" id="accRetry">重试</button></div>`; return; }
  if (ACC.state === 'out') {
    sub.textContent = '登录后可参加联机对战并同步已确认战绩';
    B.innerHTML = accOutHTML(); return;
  }
  const p = ACC.profile || {}, t = titleOf(p);
  sub.textContent = '';
  const unlocked = ACH.filter(a => REC.ach[a.id] || cloudAch()[a.id]);
  B.innerHTML = `<div class="prof">${avHTML(p.avatar, 'lg')}<div class="pinfo"><b class="pnick">${esc(p.nickname)}</b>${t ? `<span class="ptitle">${esc(t)}</span>` : ''}<small>账号 ${esc(p.username)}${p.created_at ? ' · ' + new Date(p.created_at).toLocaleDateString('zh-CN') + ' 加入' : ''}</small></div>
    <div class="pbtn"><button class="btn" data-go="PG_BAG">背包</button><button class="btn" data-go="PG_RANK">排行榜</button><button class="btn" id="accEditBtn">${ACC.edit === 'profile' ? '收起资料' : '编辑资料'}</button><button class="btn" id="accPasswordBtn">${ACC.edit === 'password' ? '收起改密' : '修改密码'}</button><button class="btn" id="accOut">退出登录</button></div></div>
  ${ACC.edit === 'profile' ? `<form id="accEditForm" class="form">
    <label><span>昵称</span><input name="n" maxlength="12" value="${esc(p.nickname)}" required></label>
    <div class="chips"><span class="lab">头像</span>${CHARS.filter(c => ORIG7.includes(c.id)).map(c => `<button type="button" class="chip" data-av="${c.id}" aria-pressed="${c.id === p.avatar}">${avHTML(c.id, 'sm')}${c.name}</button>`).join('')}</div>
    <div class="chips"><span class="lab">称号</span><button type="button" class="chip" data-ti="" aria-pressed="${!p.title}">不显示</button>${unlocked.map(a => `<button type="button" class="chip" data-ti="${a.id}" aria-pressed="${p.title === a.id}">${a.name}</button>`).join('')}${[...SHOP.owned].filter(id => SHOP_BY[id]).map(id => `<button type="button" class="chip" data-ti="${id}" aria-pressed="${p.title === id}">${esc(SHOP_BY[id].name)}</button>`).join('')}</div>
    <p class="hint">${unlocked.length || SHOP.owned.size ? '称号来自已解锁的成就和商城。' : '解锁成就或在商城购买后可以设称号。'}</p>
    ${authFeedback}
    <div class="actions" style="justify-content:flex-start"><button class="btn primary" type="submit">保存</button></div></form>` : ''}
  ${ACC.edit === 'password' ? accPasswordHTML() : ''}
  ${statsHTML(true)}
  <h3>最近对战</h3><div id="accRecent">${recentHTML()}</div>`;
  if (!ACC.recent && ACC.sb) {
    ACC.recent = 'loading';
    const uid = ACC.user.id;
    ACC.sb.from('matches').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(12)
      .then(({ data, error }) => {
        if (ACC.user?.id !== uid || ACC.recent !== 'loading') return;
        ACC.recent = error ? [] : data || [];
        const el = $('#accRecent'); if (el) el.innerHTML = recentHTML();
      });
  }
}
function statsHTML(cloud = false) {
  const s = cloud ? cloudStats() : REC.stats, rate = s.games ? Math.round(s.wins / s.games * 100) + '%' : '—';
  const tiles = [['场次', s.games], ['胜', s.wins], ['负', s.losses], ['胜率', rate], ['最高连段', s.maxHits], ['最高掉落', (DROP_LEVELS[s.maxLv] || DROP_LEVELS[0]).name], ...(cloud ? [['段位分', ACC.profile?.rating ?? '—']] : [['终结技', s.fins], ['破链', s.breaks], ['闪避', s.parries]]), ['联机胜 / 场', `${s.onW} / ${s.onG}`]];
  const rows = CHARS.map(c => { const r = s.chars[c.id] || { g: 0, w: 0 }; return `<tr><td>${avHTML(c.id, 'sm')}${c.name}<small> · ${c.title}</small></td><td class="num">${r.g}</td><td class="num">${r.w}</td><td class="num">${r.g ? Math.round(r.w / r.g * 100) + '%' : '—'}</td></tr>`; }).join('');
  const earned = cloud ? { ...REC.ach, ...cloudAch() } : REC.ach;
  const visible = ACH.filter(a => !a.retired || earned[a.id]);
  const n = visible.filter(a => earned[a.id]).length;
  const description = cloud ? '服务器已确认的联机对战' : '本机记录';
  return `<h3>战绩 <small class="mute">${description}</small></h3><div class="statgrid">${tiles.map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
  <div class="cols2"><div><h3>角色战绩</h3><div class="tablewrap"><table class="ctab"><tr><th>角色</th><th class="num">场次</th><th class="num">胜</th><th class="num">胜率</th></tr>${rows}</table></div></div>
  <div><h3>成就 <small class="mute">${n} / ${visible.length}</small></h3><div class="achgrid">${visible.map(a => { const t = earned[a.id]; return `<div class="ach${t ? ' on' : ''}" title="${esc(a.desc)}">${icSVG(a.ic, { grey: !t })}<b>${a.name}</b><small>${a.desc}${cloud && t ? (cloudAch()[a.id] ? ' · 已验证' : ' · 本机') : ''}</small></div>`; }).join('')}</div></div></div>`;
}
function recentHTML() {
  if (ACC.recent === 'loading' || ACC.recent == null) return '<p class="hint">读取中…</p>';
  if (!ACC.recent.length) return '<p class="hint">还没有对战记录。</p>';
  const R = { win: ['胜', 'w'], lose: ['负', 'l'], draw: ['平', 'd'] };
  return `<div class="tablewrap"><table class="rtab">${ACC.recent.map(m => `<tr><td><span class="res ${R[m.result][1]}">${R[m.result][0]}</span></td><td>${m.mode === 'online' ? '联机' : '电脑'}${m.verified ? ' · 已验证' : ' · 未验证'}</td><td>${avHTML(m.my_char, 'sm')}${esc((CHAR[m.my_char] || {}).name || '')}</td><td>对 ${esc(m.opp_name || '')} · ${esc((CHAR[m.opp_char] || {}).name || '')}</td><td class="num">${esc(m.rounds || '')}</td><td class="num">${m.max_hits} 连</td><td class="mute">${new Date(m.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td></tr>`).join('')}</table></div>`;
}

async function buildRank() {
  const body = $('#rankBody');
  if (!ACC.sb) { body.textContent = '排行榜服务还没开通。'; return; }
  body.textContent = '读取排行榜…';
  const { data, error } = await ACC.sb.from('duanlian_leaderboard').select('*').order('rank').limit(100);
  if (G.page !== 'PG_RANK') return;
  if (error) { body.innerHTML = '<p>排行榜读取失败。</p><button class="btn" id="rankRetry">重试</button>'; return; }
  if (!data.length) { body.textContent = '还没有已确认的联机战绩。'; return; }
  body.innerHTML = `<div class="tablewrap"><table class="ctab"><thead><tr><th>名次</th><th>玩家</th>
    <th class="num">段位分</th><th class="num">胜 / 场</th><th class="num">胜率</th></tr></thead>
    <tbody>${data.map(r => `<tr><td>${r.rank}</td><td>${avHTML(r.avatar, 'sm')}${esc(r.nickname)}</td>
    <td class="num">${r.rating}</td><td class="num">${r.wins} / ${r.games}</td><td class="num">${r.win_rate}%</td></tr>`).join('')}</tbody></table></div>`;
}
const realEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && !v.endsWith('@players.duanlian.game');
const passwordField = (name, title) => `<label><span>${title}</span><input name="${name}" type="password" autocomplete="new-password" minlength="8" maxlength="64" required></label>`;
const authFeedback = '<p class="err" role="alert"></p>';
function accOutHTML() {
  const tabs = `<div class="tabs" role="tablist">${[['in', '登录'], ['up', '注册'], ...(SUPA.EMAIL_AUTH ? [['recover', '找回密码']] : [])].map(([tab, label]) =>
    `<button data-acctab="${tab}" aria-selected="${ACC.tab === tab}">${label}</button>`).join('')}</div>`;
  const c = ACC.challenge;
  if (c) return tabs + `<form id="accChallenge" class="form">
    <p class="hint">${c.kind === 'signup' ? '验证码已发送到' : '如果该邮箱关联了账号，将收到验证码'} ${esc(c.email)}。</p>
    <label><span>邮箱验证码</span><input name="token" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" required></label>
    ${c.kind === 'recovery' ? passwordField('p', '新密码') + passwordField('again', '确认新密码') : ''}
    ${authFeedback}<div class="actions"><button class="btn" type="button" id="accResend">重新发送</button>
    <button class="btn primary" type="submit">${c.kind === 'signup' ? '验证并登录' : '重置密码'}</button></div></form>`;
  if (ACC.tab === 'recover') return tabs + `<form id="accRecover" class="form">
    <label><span>注册邮箱</span><input name="email" type="email" autocomplete="email" maxlength="254" required></label>
    ${authFeedback}<div class="actions"><button class="btn primary" type="submit">发送验证码</button></div>
    <p class="hint">使用旧账号名注册的玩家，可在登录后修改密码。</p></form>`;
  const up = ACC.tab === 'up';
  const label = up ? '账号名' : '账号名或邮箱';
  return tabs + `<form id="accForm" class="form">
    <label><span>${label}</span><input name="u" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="${up ? 16 : 254}" required></label>
    ${up && SUPA.EMAIL_AUTH ? '<label><span>邮箱</span><input name="email" type="email" autocomplete="email" maxlength="254" required></label>' : ''}
    <label><span>密码</span><input name="p" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" maxlength="64" required></label>
    ${up ? `<label><span>昵称</span><input name="n" maxlength="12" placeholder="其他玩家看到的名字"></label>
    <div class="chips"><span class="lab">头像</span>${CHARS.map((c, i) => `<button type="button" class="chip" data-av="${c.id}" aria-pressed="${i === 0}">${avHTML(c.id, 'sm')}${c.name}</button>`).join('')}</div>
    <p class="hint">账号名使用 3–16 位小写字母、数字或下划线，密码至少 8 位。${SUPA.EMAIL_AUTH ? '验证后使用邮箱登录，好友仍通过账号名添加。' : ''}</p>` : ''}
    ${authFeedback}<div class="actions"><button class="btn primary" type="submit">${up ? (SUPA.EMAIL_AUTH ? '注册并发送验证码' : '注册并登录') : '登录'}</button></div>
    </form>${statsHTML()}`;
}
function accPasswordHTML() {
  return `<form id="accPassword" class="form">
    <label><span>当前密码</span><input name="current" type="password" autocomplete="current-password" maxlength="64" required></label>
    ${passwordField('p', '新密码')}${passwordField('again', '确认新密码')}
    ${authFeedback}<div class="actions"><button class="btn primary" type="submit">保存新密码</button></div></form>`;
}
async function accAction(form, action) {
  if (ACC.busy) return;
  const feedback = form.querySelector('[role="alert"]');
  const buttons = [...form.querySelectorAll('button')];
  ACC.busy = true;
  buttons.forEach(b => { b.disabled = true; });
  feedback.textContent = '';
  try { await action(new FormData(form)); }
  catch (e) { feedback.textContent = errCN(e); }
  finally { ACC.busy = false; buttons.forEach(b => { b.disabled = false; }); }
}
function accFormSubmit(form) {
  accAction(form, async fd => {
    const u = String(fd.get('u')).trim().toLowerCase(), p = String(fd.get('p')), up = ACC.tab === 'up';
    if (up) {
      const nick = String(fd.get('n') || '').trim() || u;
      const av = form.querySelector('[data-av][aria-pressed=true]')?.dataset.av || 'CH_JIN';
      const email = String(fd.get('email') || '').trim().toLowerCase();
      if (!UNAME.test(u)) throw new Error('账号名要 3–16 位，只能用小写字母、数字和下划线');
      if (p.length < 8) throw new Error('新密码至少要 8 位');
      if ([...nick].length > 12) throw new Error('昵称最多 12 个字');
      if (SUPA.EMAIL_AUTH && !realEmail(email)) throw new Error('请输入可接收验证码的邮箱');
      await accSignUp(u, p, nick, av, email);
      if (ACC.state === 'in') toast('注册成功，欢迎来到《断链》');
    } else {
      if (!UNAME.test(u) && !realEmail(u)) throw new Error('请输入有效的登录名');
      await accSignIn(u, p);
      if (ACC.state === 'in') toast('登录成功');
    }
  });
}
function newPassword(fd) {
  const password = String(fd.get('p') || '');
  if (password.length < 8 || password.length > 64) throw new Error('新密码要 8–64 位');
  if (password !== fd.get('again')) throw new Error('两次输入的新密码不一致');
  return password;
}
function accEditSubmit(form) {
  accAction(form, async fd => {
    const nick = String(fd.get('n') || '').trim();
    if (!nick || [...nick].length > 12) throw new Error('昵称要 1–12 个字');
    const avatar = form.querySelector('[data-av][aria-pressed=true]')?.dataset.av || ACC.profile.avatar;
    const title = form.querySelector('[data-ti][aria-pressed=true]')?.dataset.ti || null;
    await accSaveProfile({ nickname: nick, avatar, title }); toast('资料已保存');
  });
}
document.addEventListener('submit', e => {
  const form = e.target;
  if (form.id === 'accForm') { e.preventDefault(); accFormSubmit(form); }
  else if (form.id === 'accEditForm') { e.preventDefault(); accEditSubmit(form); }
  else if (form.id === 'accPassword') {
    e.preventDefault(); accAction(form, async fd => {
      const password = newPassword(fd);
      if (fd.get('current') === password) throw new Error('请输入不同的新密码');
      await accChangePassword(fd.get('current'), password); toast('密码已更新');
    });
  } else if (form.id === 'accRecover') {
    e.preventDefault(); accAction(form, async fd => {
      const email = String(fd.get('email')).trim().toLowerCase();
      if (!realEmail(email)) throw new Error('请输入注册时使用的真实邮箱');
      await accSendRecovery(email);
    });
  } else if (form.id === 'accChallenge') {
    e.preventDefault(); accAction(form, async fd => {
      const kind = ACC.challenge.kind;
      await accVerify(String(fd.get('token')).trim(), kind === 'recovery' ? newPassword(fd) : null);
      toast(kind === 'recovery' ? '密码已重置，请用新密码登录' : '邮箱已验证');
    });
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.acctab && !ACC.busy) { ACC.tab = b.dataset.acctab; ACC.challenge = null; buildAccount(); return; }
  if (b.dataset.av || b.dataset.ti !== undefined && b.closest('form')) {
    const k = b.dataset.av ? 'av' : 'ti'; b.closest('.chips').querySelectorAll(`[data-${k}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); return;
  }
  if (b.id === 'accResend') {
    accAction(b.form, async () => {
      const { kind, email } = ACC.challenge;
      if (kind === 'recovery') await accSendRecovery(email);
      else {
        const { error } = await ACC.sb.auth.resend({ type: kind, email });
        if (error) throw error;
      }
      toast('已重新发送验证码');
    });
    return;
  }
  if (b.id === 'accOut' && !ACC.busy) {
    b.disabled = true;
    accSignOut().then(() => toast('已退出登录')).catch(e => { b.disabled = false; toast('退出失败：' + errCN(e)); }); return;
  }
  if ((b.id === 'accEditBtn' || b.id === 'accPasswordBtn') && !ACC.busy) {
    const panel = b.id === 'accPasswordBtn' ? 'password' : 'profile';
    ACC.edit = ACC.edit === panel ? false : panel; buildAccount(); return;
  }
  if (b.id === 'rankRetry') { buildRank(); return; }
  if (b.id === 'accRetry') { accInit(); return; }
});

