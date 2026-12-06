-- v5.7 扫码订单自动审批：玩家第一次点「我已付款」时，服务器把订单审一遍，对得上就直接发货、寄到账信，不用管理员确认。
-- 个人收款码不会通知服务器，服务器看不到钱到没到账：「对得上」只核对订单本身（金额 = 商品价格、有这张收款码、商品在售、没拥有过），
-- 再加防刷的条件（单笔上限、每个账号每天几单、全站每天总额、下单到点「我已付款」至少几秒、封禁 / 新号 / 有过驳回的账号不自动发）。
-- 审不过的订单照旧留给管理员确认，后台写明哪一条没过。自动发出去的订单在后台标「待抽查」：对完账单点「对上了」，没收到钱就「撤回」（收回道具、寄信、写日志）。
-- 设置在后台「订单」页改（只限站长），可以随时关掉。依赖 20261203000000_qrpay.sql、20261204000000_pay_sale.sql、20261206000000_pay_notify.sql。可以重复运行。

begin;

-- 设置：只有一行。默认开启（作者要求「对得上就发，无需人工」）
create table if not exists duanlian_private.pay_auto (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default true,
  max_amount numeric(8, 2) not null default 30 check (max_amount > 0 and max_amount <= 9999),   -- 单笔超过这个金额的留给人工
  user_day integer not null default 3 check (user_day between 1 and 50),                        -- 每个账号每天最多自动发几单
  day_total numeric(10, 2) not null default 300 check (day_total > 0 and day_total <= 100000),   -- 全站每天自动发货的总金额
  min_seconds integer not null default 15 check (min_seconds between 0 and 600),                -- 下单后至少过几秒才点「我已付款」（扫码付款要时间）
  need_note boolean not null default false,                                                      -- 要不要填了付款人昵称才自动发
  min_age_hours integer not null default 0 check (min_age_hours between 0 and 720),              -- 账号注册满几小时才自动发
  updated_at timestamptz,
  updated_by uuid
);
insert into duanlian_private.pay_auto (id) values (1) on conflict (id) do nothing;
revoke all on duanlian_private.pay_auto from public, anon, authenticated;

-- 每张订单第一次点「我已付款」时的审核结果；ok = 已自动发货。checked_at = 管理员抽查过（对上了或撤回了）
create table if not exists duanlian_private.pay_auto_log (
  order_id bigint primary key references public.pay_orders (id) on delete cascade,
  at timestamptz not null default now(),
  ok boolean not null,
  codes text[] not null default '{}',
  fails text[] not null default '{}',
  uid uuid not null,
  amount numeric(8, 2) not null,
  checked_at timestamptz,
  checked_by uuid
);
create index if not exists pay_auto_log_day on duanlian_private.pay_auto_log (at desc) where ok;
create index if not exists pay_auto_log_uid on duanlian_private.pay_auto_log (uid, at desc) where ok;
create index if not exists pay_auto_log_todo on duanlian_private.pay_auto_log (at desc) where ok and checked_at is null;
revoke all on duanlian_private.pay_auto_log from public, anon, authenticated;

-- 今天（北京时间）零点
create or replace function duanlian_private.pay_auto_day()
returns timestamptz language sql stable set search_path = pg_catalog as $$
  select date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai';
$$;

-- 审一张订单：对得上就发货，返回 true；对不上记下原因、订单留给人工，返回 false。每张订单只审一次
create or replace function duanlian_private.pay_auto_try(p_id bigint)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_auto; o public.pay_orders; it public.shop_items; u record;
  v_day timestamptz := duanlian_private.pay_auto_day(); v_price numeric; v_n integer; v_sum numeric; v_secs integer;
  v_codes text[] := '{}'; v_fails text[] := '{}'; v_ch text; v_name text;
begin
  select * into c from duanlian_private.pay_auto where id = 1 for update;   -- 同时到的订单排队审，不会一起冲过每天的上限
  if c.id is null or not c.enabled then return false; end if;
  select * into o from public.pay_orders where id = p_id for update;
  if o.id is null or o.status <> 'open' or o.claimed_at is null then return false; end if;
  if exists (select 1 from duanlian_private.pay_auto_log where order_id = o.id) then return false; end if;
  select * into it from public.shop_items where id = o.item_id;
  select created_at, banned_until into u from auth.users where id = o.uid;

  -- 订单本身对不对得上
  if it.id is null or not it.active then
    v_codes := v_codes || 'item'::text; v_fails := v_fails || '商品已下架'::text;
  else
    v_price := duanlian_private.pay_price(it.price_cny, it.sale_cny, it.sale_until);
    -- 认现价、原价，以及刚结束不到一天的优惠价（下单时还在优惠）
    if not (coalesce(o.amount = v_price, false) or coalesce(o.amount = it.price_cny, false)
            or coalesce(o.amount = it.sale_cny and it.sale_until >= now() - interval '1 day', false)) then
      v_codes := v_codes || 'price'::text;
      v_fails := v_fails || format('金额 ¥%s 和商品价格 ¥%s 对不上', trim_scale(o.amount), coalesce(trim_scale(v_price)::text, '?'));
    end if;
  end if;
  if not exists (select 1 from public.pay_codes where channel = o.channel and active and (amount = o.amount or amount is null)) then
    v_codes := v_codes || 'code'::text; v_fails := v_fails || format('没有%s ¥%s 的收款码', case o.channel when 'wechat' then '微信' else '支付宝' end, trim_scale(o.amount));
  end if;
  if exists (select 1 from public.inventory where uid = o.uid and item_id = o.item_id) then
    v_codes := v_codes || 'owned'::text; v_fails := v_fails || '玩家已经有这件商品'::text;
  end if;

  -- 防刷
  if o.amount > c.max_amount then
    v_codes := v_codes || 'max'::text; v_fails := v_fails || format('金额 ¥%s 超过自动发货上限 ¥%s', trim_scale(o.amount), trim_scale(c.max_amount));
  end if;
  v_secs := floor(extract(epoch from o.claimed_at - o.created_at));
  if v_secs < c.min_seconds then
    v_codes := v_codes || 'fast'::text; v_fails := v_fails || format('下单 %s 秒后就点了「我已付款」（至少 %s 秒）', greatest(v_secs, 0), c.min_seconds);
  end if;
  if c.need_note and btrim(o.payer_note) = '' then
    v_codes := v_codes || 'note'::text; v_fails := v_fails || '没填付款人昵称'::text;
  end if;
  if u.banned_until is not null and u.banned_until > now() then
    v_codes := v_codes || 'banned'::text; v_fails := v_fails || '账号封禁中'::text;
  end if;
  if c.min_age_hours > 0 and (u.created_at is null or u.created_at > now() - make_interval(hours => c.min_age_hours)) then
    v_codes := v_codes || 'young'::text; v_fails := v_fails || format('账号注册不到 %s 小时', c.min_age_hours);
  end if;
  if exists (select 1 from public.pay_orders where uid = o.uid and status = 'rejected') then
    v_codes := v_codes || 'history'::text; v_fails := v_fails || '这个账号有过没核对上的订单（驳回或撤回）'::text;
  end if;
  select count(*) into v_n from duanlian_private.pay_auto_log where ok and uid = o.uid and at >= v_day;
  if v_n >= c.user_day then
    v_codes := v_codes || 'user_day'::text; v_fails := v_fails || format('这个账号今天已经自动发了 %s 单（上限 %s）', v_n, c.user_day);
  end if;
  select coalesce(sum(amount), 0) into v_sum from duanlian_private.pay_auto_log where ok and at >= v_day;
  if v_sum + o.amount > c.day_total then
    v_codes := v_codes || 'day_total'::text; v_fails := v_fails || format('今天已经自动发了 ¥%s，再发这单超过每天上限 ¥%s', trim_scale(v_sum), trim_scale(c.day_total));
  end if;

  insert into duanlian_private.pay_auto_log (order_id, ok, codes, fails, uid, amount)
  values (o.id, cardinality(v_codes) = 0, v_codes, v_fails, o.uid, o.amount);
  if cardinality(v_codes) > 0 then return false; end if;

  -- 发货：和管理员「确认到账」一样（gm_pay_decide），只是没有管理员
  v_ch := case o.channel when 'wechat' then '微信' else '支付宝' end;
  update public.pay_orders set status = 'paid', decided_at = now(), decided_by = null, reason = '自动审批：订单对得上，自动发货' where id = o.id;
  insert into public.inventory (uid, item_id, out_trade_no) values (o.uid, o.item_id, 'QR' || o.code) on conflict do nothing;
  insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
  values (o.uid, null, '断链官方', 'system', '到账通知',
    left(format('订单 %s（%s · ¥%s）已到账：「%s」已放进背包，在背包里点「同步道具」就能看到。谢谢支持！作者之后会对账，没有收到这笔付款的订单会收回道具。',
      o.code, v_ch, trim_scale(o.amount), coalesce(it.name, o.item_id)), 300));
  select username into v_name from public.profiles where id = o.uid;
  insert into duanlian_private.gm_log (actor, actor_name, action, target, target_name, reason, detail)
  values (null, '自动审批', 'pay_auto', o.uid, v_name, '订单对得上，自动发货',
    jsonb_build_object('order', o.code, 'item', o.item_id, 'amount', o.amount, 'channel', o.channel, 'seconds', v_secs));
  return true;
end;
$$;

-- 玩家第一次点「我已付款」时审核（触发器名排在 pay_orders_notify 前面，推送时已经知道审核结果）。审核出错只记警告，订单留给人工
create or replace function duanlian_private.pay_auto_claim()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  begin
    perform duanlian_private.pay_auto_try(new.id);
  exception when others then
    raise warning 'pay_auto failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke all on function duanlian_private.pay_auto_day(), duanlian_private.pay_auto_try(bigint), duanlian_private.pay_auto_claim() from public, anon, authenticated;
drop trigger if exists pay_orders_auto on public.pay_orders;
create trigger pay_orders_auto after update of claimed_at on public.pay_orders
  for each row when (old.claimed_at is null and new.claimed_at is not null and new.status = 'open')
  execute function duanlian_private.pay_auto_claim();

-- 订单提醒：自动发了货的推「已自动发货」，没发的照旧推「待确认」并写上哪一条没过（其余同 20261206000000_pay_notify.sql）
create or replace function duanlian_private.pay_notify_claim()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare v_item text; v_nick text; v_user text; v_ch text; v_n integer; v_amt text; v_st text; a duanlian_private.pay_auto_log; v_head text;
begin
  begin
    select name into v_item from public.shop_items where id = new.item_id;
    select nickname, username into v_nick, v_user from public.profiles where id = new.uid;
    select status into v_st from public.pay_orders where id = new.id;
    select * into a from duanlian_private.pay_auto_log where order_id = new.id;
    select count(*) into v_n from public.pay_orders where status = 'open' and claimed_at is not null;
    v_ch := case new.channel when 'wechat' then '微信' else '支付宝' end;
    v_amt := trim_scale(new.amount)::text;
    v_head := format(E'订单号：%s\n商品：%s\n金额：¥%s（%s）\n玩家：%s（%s）\n付款人昵称：%s\n',
      new.code, coalesce(v_item, new.item_id), v_amt, v_ch, coalesce(nullif(duanlian_private.pay_notify_plain(v_nick), ''), '—'), coalesce(v_user, '?'),
      coalesce(nullif(duanlian_private.pay_notify_plain(new.payer_note), ''), '（没填）'));
    if v_st = 'paid' and a.ok then
      perform duanlian_private.pay_notify_send(
        format('断链 · 已自动发货 ¥%s', v_amt),
        v_head || format('订单对得上，已经自动发货。有空对一下%s账单（备注里的订单号）；没收到这笔钱就到后台「订单」页撤回：https://duanliangame.github.io/admin/#pay', v_ch),
        'order', new.code,
        jsonb_build_object('order', new.code, 'item', new.item_id, 'item_name', v_item, 'amount', new.amount, 'channel', new.channel, 'auto', true, 'pending', v_n));
    else
      perform duanlian_private.pay_notify_send(
        format('断链 · 新订单待确认 ¥%s', v_amt),
        v_head || case when a.order_id is not null and not a.ok then '没有自动发货：' || array_to_string(a.fails, '；') || E'\n' else '' end
          || format('现在共 %s 单等你确认。对照%s账单核对金额和备注里的订单号，再到后台「订单」页确认：https://duanliangame.github.io/admin/#pay', v_n, v_ch),
        'order', new.code,
        jsonb_build_object('order', new.code, 'item', new.item_id, 'item_name', v_item, 'amount', new.amount, 'channel', new.channel, 'auto', false,
          'fails', to_jsonb(coalesce(a.fails, '{}'::text[])), 'pending', v_n));
    end if;
  exception when others then
    raise warning 'pay_notify failed: %', sqlerrm;   -- 推送出错不能让玩家的「我已付款」失败
  end;
  return null;
end;
$$;
revoke all on function duanlian_private.pay_notify_claim() from public, anon, authenticated;

-- ---------- 管理后台 ----------
-- 订单列表带上自动审核结果；p_status = 'auto' 列出自动发了货、还没抽查的（其余同 20261203000000_qrpay.sql）
create or replace function public.gm_pay_orders(p_status text default 'open', p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(r), '[]') from (
    select o.id, o.code, o.item_id, s.name as item_name, o.amount, o.channel, o.status, o.payer_note, o.claimed_at, o.decided_at, o.reason, o.created_at,
      o.uid, p.username, p.nickname,
      case when a.order_id is null then null
        else jsonb_build_object('ok', a.ok, 'fails', to_jsonb(a.fails), 'at', a.at, 'checked_at', a.checked_at) end as auto
    from public.pay_orders o left join public.shop_items s on s.id = o.item_id left join public.profiles p on p.id = o.uid
      left join duanlian_private.pay_auto_log a on a.order_id = o.id
    where p_status = 'all' or o.status = p_status or (p_status = 'auto' and o.status = 'paid' and a.ok and a.checked_at is null)
    order by (o.claimed_at is null), o.claimed_at desc nulls last, o.created_at desc
    limit 50 offset greatest(0, coalesce(p_offset, 0))) r);
end;
$$;

-- 待处理：多返回自动发了货、还没抽查的单数（其余同 20261206000000_pay_notify.sql）
create or replace function public.gm_pay_pending()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'claimed', (select count(*) from public.pay_orders where status = 'open' and claimed_at is not null),
    'open', (select count(*) from public.pay_orders where status = 'open'),
    'auto_todo', (select count(*) from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id
      where a.ok and a.checked_at is null and o.status = 'paid'),
    'auto_on', coalesce((select enabled from duanlian_private.pay_auto where id = 1), false),
    'latest', (select coalesce(jsonb_agg(r), '[]') from (
      select o.id, o.code, o.amount, o.channel, o.claimed_at, s.name as item_name, p.nickname
      from public.pay_orders o left join public.shop_items s on s.id = o.item_id left join public.profiles p on p.id = o.uid
      where o.status = 'open' and o.claimed_at is not null order by o.claimed_at desc limit 5) r));
end;
$$;

-- 自动审批的设置 + 今天的情况
create or replace function public.gm_pay_auto_get()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_auto; v_day timestamptz := duanlian_private.pay_auto_day();
begin
  perform duanlian_private.gm_require(auth.uid());
  select * into c from duanlian_private.pay_auto where id = 1;
  return jsonb_build_object('enabled', c.enabled, 'max_amount', c.max_amount, 'user_day', c.user_day, 'day_total', c.day_total,
    'min_seconds', c.min_seconds, 'need_note', c.need_note, 'min_age_hours', c.min_age_hours, 'updated_at', c.updated_at,
    'today_n', (select count(*) from duanlian_private.pay_auto_log where ok and at >= v_day),
    'today_sum', (select coalesce(sum(amount), 0) from duanlian_private.pay_auto_log where ok and at >= v_day),
    'today_manual', (select count(*) from duanlian_private.pay_auto_log where not ok and at >= v_day),
    'todo', (select count(*) from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where a.ok and a.checked_at is null and o.status = 'paid'));
end;
$$;

-- 改自动审批设置（只限站长）：传 null 的项不改
create or replace function public.gm_pay_auto_set(p_enabled boolean default null, p_max_amount numeric default null, p_user_day integer default null,
  p_day_total numeric default null, p_min_seconds integer default null, p_need_note boolean default null, p_min_age_hours integer default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_auto; v_old duanlian_private.pay_auto;
begin
  perform duanlian_private.gm_require(auth.uid(), true);
  perform duanlian_private.check_limit(auth.uid(), 'gm_pay_auto', 20);
  if (p_max_amount is not null and (p_max_amount <= 0 or p_max_amount > 9999))
     or (p_user_day is not null and p_user_day not between 1 and 50)
     or (p_day_total is not null and (p_day_total <= 0 or p_day_total > 100000))
     or (p_min_seconds is not null and p_min_seconds not between 0 and 600)
     or (p_min_age_hours is not null and p_min_age_hours not between 0 and 720) then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  select * into v_old from duanlian_private.pay_auto where id = 1;
  update duanlian_private.pay_auto set
    enabled = coalesce(p_enabled, enabled), max_amount = coalesce(round(p_max_amount, 2), max_amount), user_day = coalesce(p_user_day, user_day),
    day_total = coalesce(round(p_day_total, 2), day_total), min_seconds = coalesce(p_min_seconds, min_seconds),
    need_note = coalesce(p_need_note, need_note), min_age_hours = coalesce(p_min_age_hours, min_age_hours),
    updated_at = now(), updated_by = auth.uid()
  where id = 1 returning * into c;
  perform duanlian_private.gm_write('pay_auto_set', null,
    case when c.enabled and not v_old.enabled then '开启自动审批' when v_old.enabled and not c.enabled then '关闭自动审批' else '修改自动审批条件' end,
    jsonb_build_object('enabled', c.enabled, 'max_amount', c.max_amount, 'user_day', c.user_day, 'day_total', c.day_total,
      'min_seconds', c.min_seconds, 'need_note', c.need_note, 'min_age_hours', c.min_age_hours));
  return public.gm_pay_auto_get();
end;
$$;

-- 抽查：对过账单、确实到账了，标记「对上了」
create or replace function public.gm_pay_check(p_ids bigint[])
returns integer language plpgsql security definer set search_path = pg_catalog as $$
declare v_n integer; v_codes jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  if coalesce(cardinality(p_ids), 0) not between 1 and 200 then raise exception 'bad_ids' using errcode = '22023'; end if;
  with d as (
    update duanlian_private.pay_auto_log a set checked_at = now(), checked_by = auth.uid()
    from public.pay_orders o
    where a.order_id = any(p_ids) and o.id = a.order_id and a.ok and a.checked_at is null and o.status = 'paid'
    returning o.code)
  select count(*), coalesce(jsonb_agg(code), '[]') into v_n, v_codes from d;
  if v_n > 0 then
    perform duanlian_private.gm_write('pay_check', null, format('核对账单，%s 单自动发货都到账了', v_n), jsonb_build_object('orders', v_codes));
  end if;
  return v_n;
end;
$$;

-- 撤回：已发货（自动或人工确认）的订单核对账单时没找到这笔钱——收回这张订单发的道具（挂着的称号一起摘掉）、订单改成「未确认」、寄信告诉玩家、写日志。
-- 撤回过的账号以后不再自动发货（pay_auto_try 的「有过没核对上的订单」）
create or replace function public.gm_pay_revoke(p_id bigint, p_reason text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); o public.pay_orders; v_name text; v_ch text; v_removed boolean; v_auto boolean;
begin
  perform duanlian_private.gm_require(auth.uid());
  select * into o from public.pay_orders where id = p_id for update;
  if o.id is null then raise exception 'not_found'; end if;
  if o.status <> 'paid' then raise exception 'not_paid'; end if;
  delete from public.inventory where uid = o.uid and item_id = o.item_id and out_trade_no = 'QR' || o.code;
  v_removed := found;
  if v_removed then update public.profiles set title = null where id = o.uid and title = o.item_id; end if;
  update public.pay_orders set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reason = v_reason where id = o.id;
  update duanlian_private.pay_auto_log set checked_at = now(), checked_by = auth.uid() where order_id = o.id returning ok into v_auto;
  select name into v_name from public.shop_items where id = o.item_id;
  v_ch := case o.channel when 'wechat' then '微信' else '支付宝' end;
  insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
  values (o.uid, auth.uid(), '断链官方', 'system', '订单已撤回',
    left(format('订单 %s（%s · ¥%s）核对账单时没有找到这笔付款，「%s」已收回：%s。如果确实付过钱，请带上付款记录联系作者（标题页「赞助作者」的微信）。',
      o.code, v_ch, trim_scale(o.amount), coalesce(v_name, o.item_id), v_reason), 300));
  perform duanlian_private.gm_write('pay_revoke', o.uid, v_reason,
    jsonb_build_object('order', o.code, 'item', o.item_id, 'amount', o.amount, 'channel', o.channel, 'removed', v_removed, 'auto', coalesce(v_auto, false)));
  return jsonb_build_object('id', o.id, 'status', 'rejected', 'removed', v_removed);
end;
$$;

revoke all on function public.gm_pay_orders(text, integer), public.gm_pay_pending(), public.gm_pay_auto_get(),
  public.gm_pay_auto_set(boolean, numeric, integer, numeric, integer, boolean, integer), public.gm_pay_check(bigint[]), public.gm_pay_revoke(bigint, text) from public, anon;
grant execute on function public.gm_pay_orders(text, integer), public.gm_pay_pending(), public.gm_pay_auto_get(),
  public.gm_pay_auto_set(boolean, numeric, integer, numeric, integer, boolean, integer), public.gm_pay_check(bigint[]), public.gm_pay_revoke(bigint, text) to authenticated;

notify pgrst, 'reload schema';

commit;
