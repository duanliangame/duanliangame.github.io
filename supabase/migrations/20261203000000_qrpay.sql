-- v4.6 扫码购买（半自动）：玩家用作者的固定金额收款码付款，作者在管理后台核对账单后确认，服务器才发货。
-- 个人收款码不会通知服务器，所以没有「自动到账」：订单只有管理员确认后才算付款成功。
-- 玩家只能读自己的订单；下单 / 我已付款 / 取消走 pay_order_*；确认 / 驳回 / 收款码 / 改价走 gm_*（检查管理员身份、写操作日志）。

begin;

-- 收款码：每个渠道 + 金额一张固定金额码（图片 data URL），管理员上传
create table if not exists public.pay_codes (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('wechat', 'alipay')),
  amount numeric(8, 2) not null check (amount > 0 and amount <= 9999),
  image text not null check (char_length(image) between 100 and 400000 and image ~ '^data:image/(png|jpeg|webp);base64,'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (channel, amount)
);
alter table public.pay_codes enable row level security;
drop policy if exists pay_codes_read_live on public.pay_codes;
create policy pay_codes_read_live on public.pay_codes for select to anon, authenticated using (active);
revoke all on public.pay_codes from public, anon, authenticated;
grant select on public.pay_codes to anon, authenticated;

-- 订单：open（等付款 / 等确认）→ paid（管理员确认，已发货）/ rejected（管理员驳回）/ cancelled（玩家取消）
create table if not exists public.pay_orders (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[0-9]{6}$'),
  uid uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  amount numeric(8, 2) not null check (amount > 0),
  channel text not null check (channel in ('wechat', 'alipay')),
  status text not null default 'open' check (status in ('open', 'paid', 'rejected', 'cancelled')),
  payer_note text not null default '' check (char_length(payer_note) <= 40),
  claimed_at timestamptz,
  decided_at timestamptz,
  decided_by uuid,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists pay_orders_uid_time on public.pay_orders (uid, created_at desc);
create index if not exists pay_orders_status on public.pay_orders (status, claimed_at desc nulls last, created_at desc);
create unique index if not exists pay_orders_one_open on public.pay_orders (uid, item_id) where status = 'open';
alter table public.pay_orders enable row level security;
drop policy if exists pay_orders_read_own on public.pay_orders;
create policy pay_orders_read_own on public.pay_orders for select to authenticated using (uid = auth.uid());
revoke all on public.pay_orders from public, anon, authenticated;
grant select on public.pay_orders to authenticated;

-- 下单：同一件商品只留一张未完成的订单（再下单就沿用它，换渠道时跟着换）；最多 5 张未完成订单
create or replace function public.pay_order_create(p_item text, p_channel text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_me uuid := auth.uid(); it public.shop_items; v_code text; o public.pay_orders; i integer;
begin
  if v_me is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_channel not in ('wechat', 'alipay') then raise exception 'bad_channel'; end if;
  perform duanlian_private.check_limit(v_me, 'pay_order', 6);
  select * into it from public.shop_items where id = p_item and active;
  if it.id is null then raise exception 'item_not_found'; end if;
  if exists (select 1 from public.inventory where uid = v_me and item_id = p_item) then raise exception 'already_owned'; end if;
  if not exists (select 1 from public.pay_codes where channel = p_channel and amount = it.price_cny and active) then raise exception 'no_code'; end if;
  select * into o from public.pay_orders where uid = v_me and item_id = p_item and status = 'open';
  if o.id is not null then
    update public.pay_orders set channel = p_channel, amount = it.price_cny where id = o.id returning * into o;
  else
    if (select count(*) from public.pay_orders where uid = v_me and status = 'open') >= 5 then raise exception 'too_many_open'; end if;
    for i in 1..20 loop
      v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
      exit when not exists (select 1 from public.pay_orders where code = v_code);
    end loop;
    insert into public.pay_orders (code, uid, item_id, amount, channel) values (v_code, v_me, p_item, it.price_cny, p_channel) returning * into o;
  end if;
  return jsonb_build_object('id', o.id, 'code', o.code, 'item_id', o.item_id, 'amount', o.amount, 'channel', o.channel, 'claimed_at', o.claimed_at);
end;
$$;

-- 玩家点「我已付款」：只是告诉管理员去核对，不发货
create or replace function public.pay_order_claim(p_id bigint, p_note text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.pay_orders set claimed_at = now(), payer_note = left(btrim(coalesce(p_note, '')), 40)
  where id = p_id and uid = auth.uid() and status = 'open';
  if not found then raise exception 'not_open'; end if;
end;
$$;

-- 取消：只能取消还没点「我已付款」的订单（点过的交给管理员处理，免得付了钱又取消）
create or replace function public.pay_order_cancel(p_id bigint)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.pay_orders set status = 'cancelled', decided_at = now() where id = p_id and uid = auth.uid() and status = 'open' and claimed_at is null;
  if not found then raise exception 'not_cancellable'; end if;
end;
$$;

-- ---------- 管理后台 ----------
create or replace function public.gm_pay_orders(p_status text default 'open', p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(r), '[]') from (
    select o.id, o.code, o.item_id, s.name as item_name, o.amount, o.channel, o.status, o.payer_note, o.claimed_at, o.decided_at, o.reason, o.created_at,
      o.uid, p.username, p.nickname
    from public.pay_orders o left join public.shop_items s on s.id = o.item_id left join public.profiles p on p.id = o.uid
    where p_status = 'all' or o.status = p_status
    order by (o.claimed_at is null), o.claimed_at desc nulls last, o.created_at desc
    limit 50 offset greatest(0, coalesce(p_offset, 0))) r);
end;
$$;

-- 确认到账：发货 + 寄到账信；驳回：必须填原因，寄信告诉玩家
create or replace function public.gm_pay_decide(p_id bigint, p_ok boolean, p_reason text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare o public.pay_orders; v_name text; v_ch text; v_reason text;
begin
  perform duanlian_private.gm_require(auth.uid());
  select * into o from public.pay_orders where id = p_id for update;
  if o.id is null then raise exception 'not_found'; end if;
  if o.status <> 'open' then raise exception 'already_decided'; end if;
  v_reason := case when p_ok then coalesce(nullif(btrim(coalesce(p_reason, '')), ''), '核对账单，确认到账') else duanlian_private.gm_reason(p_reason) end;
  select name into v_name from public.shop_items where id = o.item_id;
  v_ch := case o.channel when 'wechat' then '微信' else '支付宝' end;
  update public.pay_orders set status = case when p_ok then 'paid' else 'rejected' end, decided_at = now(), decided_by = auth.uid(), reason = v_reason where id = o.id;
  if p_ok then
    insert into public.inventory (uid, item_id, out_trade_no) values (o.uid, o.item_id, 'QR' || o.code) on conflict do nothing;
    insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
    values (o.uid, auth.uid(), '断链官方', 'system', '到账通知',
      left(format('订单 %s（%s · ¥%s）已确认到账：「%s」已放进背包，在背包里点「同步道具」就能看到。谢谢支持！', o.code, v_ch, trim_scale(o.amount), coalesce(v_name, o.item_id)), 300));
  else
    insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
    values (o.uid, auth.uid(), '断链官方', 'system', '订单未确认',
      left(format('订单 %s（%s · ¥%s）没有核对到付款：%s。如果已经付了钱，请带上付款记录联系作者（标题页「赞助作者」的微信）。', o.code, v_ch, trim_scale(o.amount), v_reason), 300));
  end if;
  perform duanlian_private.gm_write(case when p_ok then 'pay_confirm' else 'pay_reject' end, o.uid, v_reason,
    jsonb_build_object('order', o.code, 'item', o.item_id, 'amount', o.amount, 'channel', o.channel));
  return jsonb_build_object('id', o.id, 'status', case when p_ok then 'paid' else 'rejected' end);
end;
$$;

create or replace function public.gm_pay_codes()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(c order by c.channel, c.amount), '[]') from public.pay_codes c);
end;
$$;

-- 上传 / 替换 / 停用收款码（同一渠道同一金额只有一张）
create or replace function public.gm_pay_code_save(p_channel text, p_amount numeric, p_image text, p_active boolean)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_image is null then
    update public.pay_codes set active = coalesce(p_active, active) where channel = p_channel and amount = p_amount;
    if not found then raise exception 'not_found'; end if;
  else
    insert into public.pay_codes (channel, amount, image, active) values (p_channel, p_amount, p_image, coalesce(p_active, true))
    on conflict (channel, amount) do update set image = excluded.image, active = excluded.active, created_at = now();
  end if;
  perform duanlian_private.gm_write('pay_code', null, format('%s ¥%s', p_channel, p_amount), jsonb_build_object('channel', p_channel, 'amount', p_amount, 'active', p_active, 'image', p_image is not null));
end;
$$;

-- 改商品的人民币价格（扫码购买按这个价格找收款码）
create or replace function public.gm_item_price(p_id text, p_price numeric, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_old numeric;
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_price is null or p_price <= 0 or p_price > 9999 then raise exception 'bad_price' using errcode = '22023'; end if;
  select price_cny into v_old from public.shop_items where id = p_id;
  if not found then raise exception 'item_not_found'; end if;   -- 价格可以原本为空（例如还没定价的商品）
  update public.shop_items set price_cny = round(p_price, 2) where id = p_id;
  perform duanlian_private.gm_write('item_price', null, v_reason, jsonb_build_object('item', p_id, 'before', v_old, 'after', round(p_price, 2)));
end;
$$;

-- 后台商品目录带上人民币价格（其余同 20261128000000_gm_console.sql）
create or replace function public.gm_catalog()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name, 'descr', s.descr,
      'price_coins', s.price_coins, 'price_cny', s.price_cny, 'sort', s.sort, 'active', s.active,
      'owners', (select count(*) from public.inventory i where i.item_id = s.id)) order by s.sort, s.id), '[]')
    from public.shop_items s);
end;
$$;

revoke all on function public.pay_order_create(text, text), public.pay_order_claim(bigint, text), public.pay_order_cancel(bigint),
  public.gm_pay_orders(text, integer), public.gm_pay_decide(bigint, boolean, text), public.gm_pay_codes(),
  public.gm_pay_code_save(text, numeric, text, boolean), public.gm_item_price(text, numeric, text) from public, anon;
grant execute on function public.pay_order_create(text, text), public.pay_order_claim(bigint, text), public.pay_order_cancel(bigint),
  public.gm_pay_orders(text, integer), public.gm_pay_decide(bigint, boolean, text), public.gm_pay_codes(),
  public.gm_pay_code_save(text, numeric, text, boolean), public.gm_item_price(text, numeric, text) to authenticated;

notify pgrst, 'reload schema';

commit;
