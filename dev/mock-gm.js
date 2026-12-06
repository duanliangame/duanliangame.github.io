/* 管理后台本地测试用的假后端：python3 dev/test_gm.py 时注入，不连真实 Supabase。
   数据只在内存里，刷新就恢复。登录：gm_owner / 任意密码（站长），gm_admin（管理员），其他账号 = 不是管理员。 */
(() => {
  const now = Date.now(), iso = d => new Date(d).toISOString();
  const P = (id, username, nickname, extra = {}) => ({ id, username, nickname, avatar: 'CH_JIN', title: null, rating: 1000, stats: {}, achievements: {}, created_at: iso(now - 86400e3 * (5 + id.charCodeAt(1) % 9)), last_sign_in_at: iso(now - 3600e3), banned_until: null, sessions: 1, ...extra });
  const db = {
    players: [P('u0', 'gm_owner', '站长'), P('u1', 'gm_admin', '管理员'), P('u2', 'player_a', '阿甲', { rating: 1320, stats: { games: 40, wins: 25, onG: 12, onW: 7, maxHits: 22 }, achievements: { ACH_FIRST: true, ACH_WIN1: true } }),
      P('u3', 'player_b', '阿乙', { rating: 980, avatar: 'CH_LAN' }), P('u4', 'player_c', '阿丙'),
      // 发布验收建的测试账号（同 20261207000000_gm_formal.sql 的自动认定）：不进玩家列表、统计、群发
      P('u5', 'qa646f71194da', '发布验收1'), P('u6', 'qa646f71194db', '发布验收2')],
    testers: {},
    admins: { u0: 'owner', u1: 'admin' },
    items: [{ id: 'SHOP_DUANLIAN', kind: 'title', name: '断链者', descr: '支持作者的第一枚称号', price_coins: 60, price_cny: 6, sort: 10, active: true },
      { id: 'SHOP_PATRON', kind: 'title', name: '断链赞助人', descr: '感谢你让断链走得更远', price_coins: 300, price_cny: 30, sort: 40, active: true },
      { id: 'SHOP_PORTRAIT_EDITION', kind: 'bundle', name: '十一人立绘演武包', descr: '十一人全身立绘、动作间帧与专属奥义。可在商城试招。', price_coins: null, price_cny: 30, sort: 51, active: true },
      { id: 'SHOP_PORTRAITS', kind: 'bundle', name: '全角色立绘组合包', descr: '七名角色的原创新版立绘', price_coins: null, price_cny: 30, sort: 50, active: true }],
    inv: [{ uid: 'u2', item_id: 'SHOP_DUANLIAN', source: 'coins', at: iso(now - 86400e3) }],
    matches: [{ id: 1, user_id: 'u2', mode: 'online', my_char: 'CH_JIN', opp_char: 'CH_LAN', opp_name: '阿乙', result: 'win', max_hits: 14, created_at: iso(now - 7200e3), verified: true }],
    news: [], log: [], me: null, seq: 1, config: [], cfgSeq: 1,
    // 订单提醒（同 20261206000000_pay_notify.sql）：reply = 推送服务的回复，sent = 发出去的推送
    notify: { url: null, enabled: false, hour: 0, skipped: 0, log: [], req: 100, reply: { status: 200, body: '{"errcode":0,"errmsg":"ok"}' }, sent: [] },
    codes: [{ channel: 'wechat', amount: 6, image: 'data:image/png;base64,' + 'A'.repeat(200), active: true, created_at: iso(now - 3600e3) }],
    orders: [{ id: 1, code: '204817', uid: 'u3', item_id: 'SHOP_PATRON', amount: 30, channel: 'wechat', status: 'open', payer_note: '阿乙', claimed_at: iso(now - 600e3), decided_at: null, reason: null, created_at: iso(now - 900e3) },
      { id: 2, code: '551203', uid: 'u4', item_id: 'SHOP_DUANLIAN', amount: 6, channel: 'alipay', status: 'open', payer_note: '', claimed_at: null, decided_at: null, reason: null, created_at: iso(now - 300e3) }],
    // 自动审批（同 20261208000000_pay_auto.sql）：auto = 设置；autoLog[订单 id] = 审核结果
    auto: { enabled: true, max_amount: 30, user_day: 3, day_total: 300, min_seconds: 15, max_minutes: 10, need_note: false, min_age_hours: 0, updated_at: null }, autoLog: {},
  };
  const ACH = /^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$/;
  const fail = m => { throw new Error(m); };
  const pl = id => db.players.find(p => p.id === id) || fail('player_not_found');
  const need = () => { if (!db.me || !db.admins[db.me]) fail('not_admin'); return db.me; };
  const target = id => { const p = pl(id); if (db.admins[id] && db.admins[db.me] !== 'owner') fail('protected_admin'); return p; };
  const reason = r => { if (!r || !String(r).trim()) fail('reason_required'); return String(r).trim(); };
  const write = (action, t, r, detail) => db.log.unshift({ id: db.seq++, at: iso(Date.now()), actor_name: pl(db.me).username, action, target: t, target_name: t ? pl(t).username : null, reason: r, detail: detail || {} });
  const N = () => db.notify;
  const nKind = u => !u ? null : /^https:\/\/qyapi\.weixin\.qq\.com\//i.test(u) ? 'wecom' : /^https:\/\/oapi\.dingtalk\.com\//i.test(u) ? 'dingtalk' : /^https:\/\/open\.(feishu\.cn|larksuite\.com)\//i.test(u) ? 'feishu'
    : /^https:\/\/(sctapi\.ftqq\.com|[a-z0-9-]+\.push\.ft07\.com)\//i.test(u) ? 'serverchan' : /^https:\/\/(www\.)?pushplus\.plus\//i.test(u) ? 'pushplus' : /^https:\/\/api\.day\.app\//i.test(u) ? 'bark' : 'webhook';
  const nMask = u => u ? (u.match(/^https:\/\/[^/?#]+/) || ['https://?'])[0] + '/…' + u.slice(-4) : null;
  const nSend = (kind, order, title) => { const n = N(); if (!n.url || (kind === 'order' && !n.enabled)) return null; if (n.hour >= 30) { n.skipped++; return null; }
    n.hour++; const req = n.req++; n.sent.push({ kind, order, title, url: n.url }); n.log.unshift({ req, kind, order, at: iso(Date.now()), result: { id: req, state: 'done', ...n.reply } }); return req; };
  const banned = p => p.banned_until && (p.banned_until === 'infinity' || new Date(p.banned_until) > Date.now());
  const isTest = p => p.id in db.testers ? db.testers[p.id] : /^qa[0-9a-f]{10}[a-z]$/.test(p.username);
  const OLD = () => !!window.__GM_OLD;   // 模拟服务器还没跑 20261207000000_gm_formal.sql
  const NOAUTO = () => !!window.__GM_NOAUTO;   // 模拟服务器还没跑 20261208000000_pay_auto.sql
  const noAuto = fn => { if (NOAUTO()) fail('Could not find the function public.' + fn + ' in the schema cache'); };
  const priceNow = it => it.sale_cny != null && (!it.sale_until || new Date(it.sale_until) > Date.now()) ? +it.sale_cny : it.price_cny != null ? +it.price_cny : null;
  const autoDay = () => { const d = new Date(Date.now() + 8 * 3600e3); d.setUTCHours(0, 0, 0, 0); return d.getTime() - 8 * 3600e3; };   // 北京时间今天零点
  const autoToday = () => Object.values(db.autoLog).filter(l => l.ok && new Date(l.at) >= autoDay());
  const autoTodo = () => db.orders.filter(o => o.status === 'paid' && db.autoLog[o.id] && db.autoLog[o.id].ok && !db.autoLog[o.id].checked_at).length;
  // 审一张订单：同 duanlian_private.pay_auto_try
  const autoTry = o => {
    const c = db.auto; if (NOAUTO() || !c.enabled || db.autoLog[o.id]) return false;
    const it = db.items.find(i => i.id === o.item_id), u = db.players.find(p => p.id === o.uid) || {}, f = [], add = (k, m) => f.push([k, m]), CHN = { wechat: '微信', alipay: '支付宝' };
    if (!it || !it.active) add('item', '商品已下架');
    else { const pr = priceNow(it); if (!(+o.amount === pr || +o.amount === +it.price_cny)) add('price', `金额 ¥${+o.amount} 和商品价格 ¥${pr ?? '?'} 对不上`); }
    if (!db.codes.some(x => x.channel === o.channel && x.active && (x.amount == null || +x.amount === +o.amount))) add('code', `没有${CHN[o.channel]} ¥${+o.amount} 的收款码`);
    if (db.inv.some(i => i.uid === o.uid && i.item_id === o.item_id)) add('owned', '玩家已经有这件商品');
    if (+o.amount > c.max_amount) add('max', `金额 ¥${+o.amount} 超过自动发货上限 ¥${c.max_amount}`);
    const secs = Math.floor((new Date(o.claimed_at) - new Date(o.created_at)) / 1000);
    if (secs < c.min_seconds) add('fast', `下单 ${Math.max(secs, 0)} 秒后就点了「我已付款」（至少 ${c.min_seconds} 秒）`);
    if (c.max_minutes != null && secs > c.max_minutes * 60 + 60) add('slow', `下单 ${Math.ceil(secs / 60)} 分钟后才点「我已付款」（限时 ${c.max_minutes} 分钟）`);   // v5.8 付款限时，宽限 60 秒
    if (c.need_note && !String(o.payer_note || '').trim()) add('note', '没填付款人昵称');
    if (banned(u)) add('banned', '账号封禁中');
    if (c.min_age_hours > 0 && new Date(u.created_at) > Date.now() - c.min_age_hours * 3600e3) add('young', `账号注册不到 ${c.min_age_hours} 小时`);
    if (db.orders.some(x => x.uid === o.uid && x.status === 'rejected')) add('history', '这个账号有过没核对上的订单（驳回或撤回）');
    const today = autoToday(), n = today.filter(l => l.uid === o.uid).length, sum = today.reduce((a, l) => a + +l.amount, 0);
    if (n >= c.user_day) add('user_day', `这个账号今天已经自动发了 ${n} 单（上限 ${c.user_day}）`);
    if (sum + +o.amount > c.day_total) add('day_total', `今天已经自动发了 ¥${sum}，再发这单超过每天上限 ¥${c.day_total}`);
    db.autoLog[o.id] = { ok: !f.length, codes: f.map(x => x[0]), fails: f.map(x => x[1]), at: iso(Date.now()), checked_at: null, uid: o.uid, amount: +o.amount };
    if (f.length) return false;
    o.status = 'paid'; o.decided_at = iso(Date.now()); o.reason = '自动审批：订单对得上，自动发货';
    db.inv.push({ uid: o.uid, item_id: o.item_id, source: 'qr', at: iso(Date.now()), out_trade_no: 'QR' + o.code });
    (db.mail = db.mail || []).push({ to: o.uid, subject: '到账通知', body: o.code });
    db.log.unshift({ id: db.seq++, at: iso(Date.now()), actor_name: '自动审批', action: 'pay_auto', target: o.uid, target_name: u.username || null, reason: '订单对得上，自动发货', detail: { order: o.code, item: o.item_id, amount: o.amount, channel: o.channel } });
    return true;
  };
  const F = {
    gm_me: () => { need(); return { uid: db.me, username: pl(db.me).username, role: db.admins[db.me] }; },
    gm_overview: () => { need(); const f = db.players.filter(p => OLD() || !isTest(p)); return { ...(OLD() ? {} : { tests: db.players.length - f.length, cpu_1d: 4 }),
      players: f.length, new_1d: 1, new_7d: f.length, active_1d: 3, active_7d: 4, banned: f.filter(banned).length, matches_1d: 6, online_1d: 2,
      rooms_live: 1, queue_live: 0, items_owned: db.inv.length, announcements: db.news.filter(n => n.active).length,
      signups: [3, 1, 0, 2, 4, 1, 2].map((n, i) => ({ d: iso(now - 86400e3 * (6 - i)).slice(0, 10), n })), games: [5, 9, 3, 7, 12, 6, 8].map((n, i) => ({ d: iso(now - 86400e3 * (6 - i)).slice(0, 10), n })), recent: db.log.slice(0, 8) }; },
    gm_players: a => { need();
      if (OLD() && 'p_scope' in a) fail('Could not find the function public.gm_players(p_offset, p_query, p_scope, p_sort) in the schema cache');
      const q = (a.p_query || '').toLowerCase(), scope = OLD() ? null : a.p_scope || 'formal';
      if (scope && !['formal', 'banned', 'admin', 'test'].includes(scope)) fail('bad_scope');
      const inScope = p => !scope || (scope === 'formal' ? !isTest(p) : scope === 'banned' ? !isTest(p) && banned(p) : scope === 'admin' ? !!db.admins[p.id] : isTest(p));
      let rows = db.players.filter(p => inScope(p) && (!q || p.username.includes(q) || p.nickname.toLowerCase().includes(q) || p.id === q));
      if (a.p_sort === 'rating') rows = rows.slice().sort((x, y) => y.rating - x.rating);
      const counts = { formal: db.players.filter(p => !isTest(p)).length, banned: db.players.filter(p => !isTest(p) && banned(p)).length, admin: Object.keys(db.admins).length, test: db.players.filter(isTest).length };
      return { total: rows.length, ...(OLD() ? {} : { counts }), rows: rows.slice(a.p_offset || 0, (a.p_offset || 0) + 50).map(p => ({ ...p, banned: banned(p), games: p.stats.games || 0, online_games: p.stats.onG || 0,
        admin: !!db.admins[p.id], items: db.inv.filter(i => i.uid === p.id).length, ...(OLD() ? {} : { test: isTest(p) }) })) }; },
    gm_player: a => { need(); const p = pl(a.p_target); return { ...p, banned: banned(p), admin: db.admins[p.id] || null, friends: 2, ...(OLD() ? {} : { test: isTest(p) }),
      inventory: db.inv.filter(i => i.uid === p.id).map(i => { const it = db.items.find(x => x.id === i.item_id); return { id: it.id, name: it.name, kind: it.kind, at: i.at, source: i.source }; }),
      matches: db.matches.filter(m => m.user_id === p.id), log: db.log.filter(l => l.target === p.id) }; },
    gm_catalog: () => { need(); return db.items.map(i => ({ ...i, owners: db.inv.filter(x => x.item_id === i.id).length })); },
    gm_matches: () => { need(); return { games: [{ id: 'g1', opened_at: iso(now - 7200e3), status: 'verified', host: 'player_a', guest: 'player_b', winner_slot: 0, spar: false }], rooms: [{ id: 'r1', code: '4821', host: 'player_c', guest: null, spar: false, matched: false, host_until: iso(now + 30e3) }] }; },
    gm_log: a => { need(); return db.log.filter(l => !a.p_target || l.target === a.p_target); },
    gm_player_edit: a => { need(); const r = reason(a.p_reason), p = target(a.p_target), before = { nickname: p.nickname, avatar: p.avatar, title: p.title, rating: p.rating };
      if (a.p_rating != null && (a.p_rating < 0 || a.p_rating > 5000)) fail('bad_rating');
      const title = a.p_title === '' ? null : a.p_title ?? p.title;
      if (title && title.startsWith('SHOP_') && !db.inv.some(i => i.uid === p.id && i.item_id === title)) fail('title not owned');
      Object.assign(p, { nickname: a.p_nickname || p.nickname, avatar: a.p_avatar || p.avatar, title, rating: a.p_rating ?? p.rating });
      write('edit_profile', p.id, r, { before, after: { nickname: p.nickname, avatar: p.avatar, title: p.title, rating: p.rating } }); },
    gm_item: a => { need(); const r = reason(a.p_reason); if (!db.items.some(i => i.id === a.p_item)) fail('item_not_found'); let changed = 0, skipped = 0;
      for (const t of a.p_targets) { const p = db.players.find(x => x.id === t); if (!p) { skipped++; continue; }
        const has = db.inv.findIndex(i => i.uid === t && i.item_id === a.p_item);
        if (a.p_op === 'grant' && has < 0) { db.inv.push({ uid: t, item_id: a.p_item, source: 'gm', at: iso(Date.now()) }); changed++; write('grant_item', t, r, { item: a.p_item }); }
        else if (a.p_op === 'revoke' && has >= 0) { db.inv.splice(has, 1); if (p.title === a.p_item) p.title = null; changed++; write('revoke_item', t, r, { item: a.p_item }); }
        else skipped++; }
      return { changed, skipped }; },
    gm_achievement: a => { need(); const r = reason(a.p_reason), p = target(a.p_target); if (!ACH.test(a.p_ach)) fail('bad_achievement');
      if (a.p_op === 'grant') p.achievements[a.p_ach] = true; else { delete p.achievements[a.p_ach]; if (p.title === a.p_ach) p.title = null; }
      write(a.p_op + '_achievement', p.id, r, { achievement: a.p_ach }); },
    gm_reset_record: a => { need(); const r = reason(a.p_reason), p = target(a.p_target); const n = db.matches.filter(m => m.user_id === p.id).length;
      db.matches = db.matches.filter(m => m.user_id !== p.id); p.stats = {}; p.rating = 1000; write('reset_record', p.id, r, { matches_deleted: n }); },
    gm_ban: a => { need(); const r = reason(a.p_reason), p = target(a.p_target); if (p.id === db.me) fail('cannot_ban_self');
      p.banned_until = a.p_hours === 0 ? null : a.p_hours === -1 ? 'infinity' : iso(Date.now() + a.p_hours * 3600e3); if (p.banned_until) p.sessions = 0;
      write(p.banned_until ? 'ban' : 'unban', p.id, r, { hours: a.p_hours, until: p.banned_until }); return p.banned_until; },
    gm_kick: a => { need(); const r = reason(a.p_reason), p = target(a.p_target); const n = p.sessions; p.sessions = 0; write('kick', p.id, r, { sessions: n }); return n; },
    gm_item_save: a => { need(); const r = reason(a.p_reason); let it = db.items.find(i => i.id === a.p_id); const isNew = !it;
      if (!it) { it = { id: a.p_id }; db.items.push(it); } Object.assign(it, { kind: a.p_kind, name: a.p_name, descr: a.p_descr, price_coins: a.p_price_coins, sort: a.p_sort, active: a.p_active });
      write(isNew ? 'create_item' : 'edit_item', null, r, { item: a.p_id }); },
    gm_announcements: () => { need(); return db.news.slice().reverse(); },
    gm_pay_orders: a => { need(); const st = a.p_status || 'open', L = o => db.autoLog[o.id];
      return db.orders.filter(o => st === 'all' || o.status === st || (st === 'auto' && !NOAUTO() && o.status === 'paid' && L(o) && L(o).ok && !L(o).checked_at)).sort((x, y) => (!!y.claimed_at - !!x.claimed_at) || (y.id - x.id))
        .map(o => { const p = db.players.find(x => x.id === o.uid) || {}, it = db.items.find(i => i.id === o.item_id) || {}, l = L(o);
          return { ...o, item_name: it.name, username: p.username, nickname: p.nickname, ...(NOAUTO() ? {} : { auto: l ? { ok: l.ok, fails: l.fails, at: l.at, checked_at: l.checked_at } : null }) }; }); },
    gm_pay_decide: a => { need(); const o = db.orders.find(x => x.id === a.p_id) || fail('not_found'); if (o.status !== 'open') fail('already_decided');
      const r = a.p_ok ? (String(a.p_reason || '').trim() || '核对账单，确认到账') : reason(a.p_reason);
      o.status = a.p_ok ? 'paid' : 'rejected'; o.decided_at = iso(Date.now()); o.reason = r;
      if (a.p_ok && !db.inv.some(i => i.uid === o.uid && i.item_id === o.item_id)) db.inv.push({ uid: o.uid, item_id: o.item_id, source: 'qr', at: iso(Date.now()), out_trade_no: 'QR' + o.code });
      (db.mail = db.mail || []).push({ to: o.uid, subject: a.p_ok ? '到账通知' : '订单未确认', body: o.code });
      write(a.p_ok ? 'pay_confirm' : 'pay_reject', o.uid, r, { order: o.code, item: o.item_id, amount: o.amount }); return { id: o.id, status: o.status }; },
    gm_pay_pending: () => { need(); const c = db.orders.filter(o => o.status === 'open' && o.claimed_at).sort((x, y) => new Date(y.claimed_at) - new Date(x.claimed_at));
      return { claimed: c.length, open: db.orders.filter(o => o.status === 'open').length, ...(NOAUTO() ? {} : { auto_todo: autoTodo(), auto_on: db.auto.enabled }), latest: c.slice(0, 5).map(o => ({ id: o.id, code: o.code, amount: o.amount, channel: o.channel, claimed_at: o.claimed_at,
        item_name: (db.items.find(i => i.id === o.item_id) || {}).name, nickname: (db.players.find(p => p.id === o.uid) || {}).nickname })) }; },
    gm_notify_get: () => { need(); const n = N(); return { set: !!n.url, url: nMask(n.url), kind: nKind(n.url), enabled: n.enabled, limit: 30, hour_count: n.hour, skipped: n.skipped,
      recent: n.log.slice(0, 5).map(l => ({ kind: l.kind, order: l.order, at: l.at, result: l.result })) }; },
    gm_notify_set: a => { need(); if (db.admins[db.me] !== 'owner') fail('not_admin'); const n = N(), u = String(a.p_url ?? '').trim();
      if (a.p_url != null && u) { const host = ((u.match(/^https:\/\/([^/?#:]+)/) || [])[1] || '').toLowerCase();
        if (u.length > 400 || /\s/.test(u) || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || /(^|\.)(localhost|local|internal|supabase\.co|supabase\.in)$/.test(host)) fail('bad_url'); }
      if (a.p_url != null) n.url = u || null; n.enabled = !!n.url && (a.p_enabled ?? n.enabled);
      write('notify_set', null, !n.url ? '清除推送地址' : n.enabled ? '开启订单提醒' : '关闭订单提醒', { url: nMask(n.url), kind: nKind(n.url), enabled: n.enabled }); return F.gm_notify_get(); },
    gm_notify_test: () => { need(); if (db.admins[db.me] !== 'owner') fail('not_admin'); if (!N().url) fail('notify_not_set'); const id = nSend('test', null, '断链 · 订单提醒测试'); if (id == null) fail('notify_limited'); return { id }; },
    gm_notify_result: a => { need(); const l = N().log.find(x => x.req === a.p_id) || fail('not_found'); return l.result; },
    gm_pay_auto_get: () => { need(); noAuto('gm_pay_auto_get'); const t = autoToday();
      return { ...db.auto, today_n: t.length, today_sum: t.reduce((a, l) => a + +l.amount, 0), today_manual: Object.values(db.autoLog).filter(l => !l.ok && new Date(l.at) >= autoDay()).length, todo: autoTodo() }; },
    gm_pay_auto_set: a => { need(); noAuto('gm_pay_auto_set'); if (db.admins[db.me] !== 'owner') fail('not_admin');
      const bad = (v, ok) => v != null && !ok(v);
      if (bad(a.p_max_amount, v => v > 0 && v <= 9999) || bad(a.p_user_day, v => v >= 1 && v <= 50) || bad(a.p_day_total, v => v > 0 && v <= 100000) || bad(a.p_min_seconds, v => v >= 0 && v <= 600) || bad(a.p_min_age_hours, v => v >= 0 && v <= 720) || bad(a.p_max_minutes, v => Number.isInteger(v) && v >= 1 && v <= 120)) fail('bad_value');
      const c = db.auto, was = c.enabled, pick = (k, v) => { if (v != null) c[k] = v; };
      pick('enabled', a.p_enabled); pick('max_amount', a.p_max_amount); pick('user_day', a.p_user_day); pick('day_total', a.p_day_total); pick('min_seconds', a.p_min_seconds); pick('need_note', a.p_need_note); pick('min_age_hours', a.p_min_age_hours); pick('max_minutes', a.p_max_minutes);
      c.updated_at = iso(Date.now());
      const { updated_at, ...detail } = c; write('pay_auto_set', null, c.enabled && !was ? '开启自动审批' : was && !c.enabled ? '关闭自动审批' : '修改自动审批条件', detail); return F.gm_pay_auto_get(); },
    gm_pay_check: a => { need(); noAuto('gm_pay_check'); if (!a.p_ids || !a.p_ids.length || a.p_ids.length > 200) fail('bad_ids');
      const done = db.orders.filter(o => a.p_ids.includes(o.id) && o.status === 'paid' && db.autoLog[o.id] && db.autoLog[o.id].ok && !db.autoLog[o.id].checked_at);
      done.forEach(o => { db.autoLog[o.id].checked_at = iso(Date.now()); });
      if (done.length) write('pay_check', null, `核对账单，${done.length} 单自动发货都到账了`, { orders: done.map(o => o.code) }); return done.length; },
    gm_pay_revoke: a => { need(); noAuto('gm_pay_revoke'); const r = reason(a.p_reason); const o = db.orders.find(x => x.id === a.p_id) || fail('not_found'); if (o.status !== 'paid') fail('not_paid');
      const i = db.inv.findIndex(x => x.uid === o.uid && x.item_id === o.item_id && x.out_trade_no === 'QR' + o.code), removed = i >= 0;
      if (removed) { db.inv.splice(i, 1); const p = pl(o.uid); if (p.title === o.item_id) p.title = null; }
      o.status = 'rejected'; o.decided_at = iso(Date.now()); o.reason = r; const l = db.autoLog[o.id]; if (l) l.checked_at = iso(Date.now());
      (db.mail = db.mail || []).push({ to: o.uid, subject: '订单已撤回', body: o.code + ' ' + r });
      write('pay_revoke', o.uid, r, { order: o.code, item: o.item_id, amount: o.amount, channel: o.channel, removed, auto: !!(l && l.ok) }); return { id: o.id, status: 'rejected', removed }; },
    gm_pay_codes: () => { need(); return db.codes.slice().sort((x, y) => x.channel.localeCompare(y.channel) || (x.amount ?? -1) - (y.amount ?? -1)); },
    gm_pay_code_save: a => { need(); let c = db.codes.find(x => x.channel === a.p_channel && (x.amount == null ? a.p_amount == null : a.p_amount != null && +x.amount === +a.p_amount));
      if (a.p_image == null) { if (!c) fail('not_found'); c.active = a.p_active ?? c.active; }
      else { if (!/^data:image\/(png|jpeg|webp);base64,/.test(a.p_image)) fail('bad image');
        if (c) Object.assign(c, { image: a.p_image, active: a.p_active ?? true }); else db.codes.push(c = { channel: a.p_channel, amount: a.p_amount == null ? null : +a.p_amount, image: a.p_image, active: a.p_active ?? true, created_at: iso(Date.now()) }); }
      write('pay_code', null, a.p_channel + ' ¥' + a.p_amount, { channel: a.p_channel, amount: a.p_amount, active: a.p_active }); },
    gm_item_sale: a => { need(); const r = reason(a.p_reason); if (!a.p_ids || !a.p_ids.length) fail('no_items');
      if (a.p_sale != null && !(a.p_sale > 0 && a.p_sale <= 9999)) fail('bad_price'); if (a.p_pct != null && !(a.p_pct >= 1 && a.p_pct <= 99)) fail('bad_pct');
      if (a.p_until && new Date(a.p_until) <= new Date()) fail('bad_until'); let n = 0;
      for (const it of db.items.filter(i => a.p_ids.includes(i.id))) { if (a.p_pct != null && a.p_sale == null && it.price_cny == null) continue; n++;
        it.sale_cny = a.p_sale != null ? Math.round(a.p_sale * 100) / 100 : a.p_pct != null ? Math.max(.01, Math.round(it.price_cny * a.p_pct) / 100) : null;
        it.sale_until = a.p_sale == null && a.p_pct == null ? null : a.p_until || null; }
      write('item_sale', null, r, { items: a.p_ids, sale: a.p_sale, pct: a.p_pct, until: a.p_until, count: n }); return n; },
    gm_item_price: a => { need(); const r = reason(a.p_reason); const it = db.items.find(i => i.id === a.p_id) || fail('item_not_found'); if (!(a.p_price > 0 && a.p_price <= 9999)) fail('bad_price');
      const before = it.price_cny; it.price_cny = Math.round(a.p_price * 100) / 100; write('item_price', null, r, { item: it.id, before, after: it.price_cny }); },
    gm_mail: a => { need(); const s = String(a.p_subject || '').trim(), b = String(a.p_body || '').trim(); if (!s || s.length > 30 || !b || b.length > 300) fail('bad length');
      const to = a.p_targets || db.players.filter(p => OLD() || !isTest(p)).map(p => p.id); (db.mail = db.mail || []).push(...to.map(t => ({ to: t, subject: s, body: b }))); write('mail', a.p_targets && a.p_targets.length === 1 ? a.p_targets[0] : null, s, { count: to.length, all: !a.p_targets }); return to.length; },
    gm_announce: a => { need(); if (a.p_id == null) { const id = db.seq++; db.news.push({ id, body: a.p_body, level: a.p_level, active: true, starts_at: iso(Date.now() - 1000), ends_at: a.p_hours ? iso(Date.now() + a.p_hours * 3600e3) : null, created_at: iso(Date.now()) }); write('announce', null, a.p_body, { id }); return id; }
      const n = db.news.find(x => x.id === a.p_id) || fail('not_found'); n.active = a.p_active; write('announce_toggle', null, n.body, { id: n.id, active: n.active }); return n.id; },
    gm_config_list: a => { need(); return db.config.slice().reverse().slice(0, a.p_limit || 20); },
    gm_config_save: a => { need(); const r = reason(a.p_reason); if (!a.p_data || typeof a.p_data !== 'object' || JSON.stringify(a.p_data).length > 6000) fail('invalid_config');
      const v = { version: db.cfgSeq++, data: a.p_data, note: r, created_at: iso(Date.now()), by: pl(db.me).username }; db.config.push(v); write('config_save', null, r, { version: v.version }); return v.version; },
    gm_set_test: a => { need(); if (OLD()) fail('Could not find the function public.gm_set_test'); const r = reason(a.p_reason), p = pl(a.p_target);
      if (a.p_test && db.admins[p.id]) fail('admin_not_test'); const before = isTest(p); db.testers[p.id] = !!a.p_test; write('set_test', p.id, r, { test: !!a.p_test, before }); return !!a.p_test; },
    gm_admins: () => { need(); return Object.entries(db.admins).map(([uid, role]) => ({ uid, role, username: pl(uid).username, nickname: pl(uid).nickname, added_at: iso(now - 86400e3) })); },
    gm_admin_set: a => { need(); if (db.admins[db.me] !== 'owner') fail('not_admin'); const r = reason(a.p_reason); const p = db.players.find(x => x.username === a.p_username) || fail('player_not_found');
      if (p.id === db.me) fail('cannot_change_self'); if (a.p_role) db.admins[p.id] = a.p_role; else delete db.admins[p.id]; write('admin_set', p.id, r, { role: a.p_role || null }); },
  };
  window.__GM_DB = db;
  // 模拟玩家点「我已付款」（服务器触发器先自动审批，再推送）
  window.__GM_CLAIM = (id, note) => { const o = db.orders.find(x => x.id === id); if (!o || o.status !== 'open' || o.claimed_at) return null; o.claimed_at = iso(Date.now()); if (note != null) o.payer_note = note;
    return nSend('order', o.code, (autoTry(o) ? '断链 · 已自动发货 ¥' : '断链 · 新订单待确认 ¥') + o.amount); };
  window.__GM_MOCK = {
    rpc: async (fn, args) => { await new Promise(r => setTimeout(r, 20)); if (!F[fn]) throw new Error('no rpc ' + fn); return JSON.parse(JSON.stringify(F[fn](args) ?? null)); },
    byUsernames: async list => db.players.filter(p => list.includes(p.username)).map(p => ({ id: p.id, username: p.username })),
    signIn: async u => { const p = db.players.find(x => x.username === u.toLowerCase()); if (!p) throw new Error('Invalid login credentials'); db.me = p.id; sessionStorage.setItem('gm.mock.me', p.id); },
    signOut: async () => { db.me = null; sessionStorage.removeItem('gm.mock.me'); },
    session: async () => { db.me = sessionStorage.getItem('gm.mock.me'); return db.me ? { user: { id: db.me } } : null; },
  };
})();
