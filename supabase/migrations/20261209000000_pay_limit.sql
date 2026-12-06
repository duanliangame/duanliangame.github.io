-- v5.8 付款限时：玩家选好商品、点了微信 / 支付宝以后，收款码弹窗倒计时（默认 10 分钟，后台「订单」页「自动审批」卡片里站长能改）。
-- 限时内点「我已付款」照常走自动审批（20261208000000_pay_auto.sql）；超过限时才点的不自动发货，留给管理员核对账单（审核原因「slow」），付了钱的玩家照样能拿到。
-- 同一件商品重新选付款方式（或从「我的订单」点「去付款」）会重新出码：沿用原订单号，下单时间改成现在，限时和「至少几秒」都从现在算。
-- pay_order_create 多返回 created_at / limit_s（限时秒数）/ auto（自动审批开着没有），游戏按它显示倒计时和说明。依赖 20261208000000_pay_auto.sql。可以重复运行。

begin;

alter table duanlian_private.pay_auto add column if not exists max_minutes integer not null default 10;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pay_auto_max_minutes_check' and conrelid = 'duanlian_private.pay_auto'::regclass) then
    alter table duanlian_private.pay_auto add constraint pay_auto_max_minutes_check check (max_minutes between 1 and 120);
  end if;
end $$;

-- 下单 / 重新出码：同 20261204000000_pay_sale.sql，另外重新出码时下单时间改成现在，并返回限时
create or replace function public.pay_order_create(p_item text, p_channel text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_me uuid := auth.uid(); it public.shop_items; v_price numeric; v_code text; o public.pay_orders; i integer; c duanlian_private.pay_auto;
begin
  if v_me is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_channel not in ('wechat', 'alipay') then raise exception 'bad_channel'; end if;
  perform duanlian_private.check_limit(v_me, 'pay_order', 6);
  select * into it from public.shop_items where id = p_item and active;
  if it.id is null then raise exception 'item_not_found'; end if;
  v_price := duanlian_private.pay_price(it.price_cny, it.sale_cny, it.sale_until);
  if v_price is null then raise exception 'no_price'; end if;
  if exists (select 1 from public.inventory where uid = v_me and item_id = p_item) then raise exception 'already_owned'; end if;
  if not exists (select 1 from public.pay_codes where channel = p_channel and active and (amount = v_price or amount is null)) then raise exception 'no_code'; end if;
  select * into o from public.pay_orders where uid = v_me and item_id = p_item and status = 'open';
  if o.id is not null then
    if o.claimed_at is null then
      update public.pay_orders set channel = p_channel, amount = v_price, created_at = now() where id = o.id returning * into o;   -- 重新选付款方式 = 重新出码，限时重新算
    end if;
  else
    if (select count(*) from public.pay_orders where uid = v_me and status = 'open') >= 5 then raise exception 'too_many_open'; end if;
    for i in 1..20 loop
      v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
      exit when not exists (select 1 from public.pay_orders where code = v_code);
    end loop;
    insert into public.pay_orders (code, uid, item_id, amount, channel) values (v_code, v_me, p_item, v_price, p_channel) returning * into o;
  end if;
  select * into c from duanlian_private.pay_auto where id = 1;
  return jsonb_build_object('id', o.id, 'code', o.code, 'item_id', o.item_id, 'amount', o.amount, 'channel', o.channel, 'claimed_at', o.claimed_at,
    'created_at', o.created_at, 'limit_s', coalesce(c.max_minutes, 10) * 60, 'auto', coalesce(c.enabled, false));
end;
$$;

-- 审一张订单：同 20261208000000_pay_auto.sql，多了一条「超过付款限时」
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
  -- v5.8 付款限时：超过限时（再宽限 60 秒，玩家那边的倒计时比服务器晚开始一点）才点的不自动发，留给人工核对
  if v_secs > c.max_minutes * 60 + 60 then
    v_codes := v_codes || 'slow'::text; v_fails := v_fails || format('下单 %s 分钟后才点「我已付款」（限时 %s 分钟）', ceil(v_secs / 60.0)::integer, c.max_minutes);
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

revoke all on function duanlian_private.pay_auto_try(bigint) from public, anon, authenticated;

-- 后台：读 / 改自动审批设置，多了 max_minutes（付款限时，1～120 分钟）
create or replace function public.gm_pay_auto_get()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_auto; v_day timestamptz := duanlian_private.pay_auto_day();
begin
  perform duanlian_private.gm_require(auth.uid());
  select * into c from duanlian_private.pay_auto where id = 1;
  return jsonb_build_object('enabled', c.enabled, 'max_amount', c.max_amount, 'user_day', c.user_day, 'day_total', c.day_total,
    'min_seconds', c.min_seconds, 'need_note', c.need_note, 'min_age_hours', c.min_age_hours, 'max_minutes', c.max_minutes, 'updated_at', c.updated_at,
    'today_n', (select count(*) from duanlian_private.pay_auto_log where ok and at >= v_day),
    'today_sum', (select coalesce(sum(amount), 0) from duanlian_private.pay_auto_log where ok and at >= v_day),
    'today_manual', (select count(*) from duanlian_private.pay_auto_log where not ok and at >= v_day),
    'todo', (select count(*) from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where a.ok and a.checked_at is null and o.status = 'paid'));
end;
$$;

drop function if exists public.gm_pay_auto_set(boolean, numeric, integer, numeric, integer, boolean, integer);   -- 多了一个参数，旧的签名先删掉，免得留下两个同名函数
create or replace function public.gm_pay_auto_set(p_enabled boolean default null, p_max_amount numeric default null, p_user_day integer default null,
  p_day_total numeric default null, p_min_seconds integer default null, p_need_note boolean default null, p_min_age_hours integer default null,
  p_max_minutes integer default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_auto; v_old duanlian_private.pay_auto;
begin
  perform duanlian_private.gm_require(auth.uid(), true);
  perform duanlian_private.check_limit(auth.uid(), 'gm_pay_auto', 20);
  if (p_max_amount is not null and (p_max_amount <= 0 or p_max_amount > 9999))
     or (p_user_day is not null and p_user_day not between 1 and 50)
     or (p_day_total is not null and (p_day_total <= 0 or p_day_total > 100000))
     or (p_min_seconds is not null and p_min_seconds not between 0 and 600)
     or (p_min_age_hours is not null and p_min_age_hours not between 0 and 720)
     or (p_max_minutes is not null and p_max_minutes not between 1 and 120) then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  select * into v_old from duanlian_private.pay_auto where id = 1;
  update duanlian_private.pay_auto set
    enabled = coalesce(p_enabled, enabled), max_amount = coalesce(round(p_max_amount, 2), max_amount), user_day = coalesce(p_user_day, user_day),
    day_total = coalesce(round(p_day_total, 2), day_total), min_seconds = coalesce(p_min_seconds, min_seconds),
    need_note = coalesce(p_need_note, need_note), min_age_hours = coalesce(p_min_age_hours, min_age_hours), max_minutes = coalesce(p_max_minutes, max_minutes),
    updated_at = now(), updated_by = auth.uid()
  where id = 1 returning * into c;
  perform duanlian_private.gm_write('pay_auto_set', null,
    case when c.enabled and not v_old.enabled then '开启自动审批' when v_old.enabled and not c.enabled then '关闭自动审批' else '修改自动审批条件' end,
    jsonb_build_object('enabled', c.enabled, 'max_amount', c.max_amount, 'user_day', c.user_day, 'day_total', c.day_total,
      'min_seconds', c.min_seconds, 'need_note', c.need_note, 'min_age_hours', c.min_age_hours, 'max_minutes', c.max_minutes));
  return public.gm_pay_auto_get();
end;
$$;

revoke all on function public.pay_order_create(text, text), public.gm_pay_auto_get(), public.gm_pay_auto_set(boolean, numeric, integer, numeric, integer, boolean, integer, integer) from public, anon;
grant execute on function public.pay_order_create(text, text), public.gm_pay_auto_get(), public.gm_pay_auto_set(boolean, numeric, integer, numeric, integer, boolean, integer, integer) to authenticated;

notify pgrst, 'reload schema';

commit;
