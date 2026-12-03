-- v4.7 扫码购买升级：通用收款码 + 限时优惠价
-- 通用码：pay_codes.amount 为空 = 不定金额的收款码（玩家扫码后自己输入金额），每个渠道最多一张；有固定金额码时优先用固定金额码。
-- 优惠价：shop_items.sale_cny 有值、并且没过 sale_until（为空 = 不限时）时按优惠价下单。改价 / 优惠都由管理员实时修改，不用发版。
-- 依赖 20261203000000_qrpay.sql。

begin;

alter table public.pay_codes alter column amount drop not null;
create unique index if not exists pay_codes_any on public.pay_codes (channel) where amount is null;

alter table public.shop_items add column if not exists sale_cny numeric(8, 2) check (sale_cny is null or (sale_cny > 0 and sale_cny <= 9999));
alter table public.shop_items add column if not exists sale_until timestamptz;

-- 现价：优惠中按优惠价，否则原价
create or replace function duanlian_private.pay_price(p_price numeric, p_sale numeric, p_until timestamptz)
returns numeric language sql stable set search_path = pg_catalog as $$
  select case when p_sale is not null and (p_until is null or p_until > now()) then p_sale else p_price end;
$$;
revoke all on function duanlian_private.pay_price(numeric, numeric, timestamptz) from public, anon, authenticated;

-- 下单：按现价；有这个金额的固定码或这个渠道的通用码都行。点过「我已付款」的订单不再改金额（管理员按当时的金额对账）
create or replace function public.pay_order_create(p_item text, p_channel text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_me uuid := auth.uid(); it public.shop_items; v_price numeric; v_code text; o public.pay_orders; i integer;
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
      update public.pay_orders set channel = p_channel, amount = v_price where id = o.id returning * into o;
    end if;
  else
    if (select count(*) from public.pay_orders where uid = v_me and status = 'open') >= 5 then raise exception 'too_many_open'; end if;
    for i in 1..20 loop
      v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
      exit when not exists (select 1 from public.pay_orders where code = v_code);
    end loop;
    insert into public.pay_orders (code, uid, item_id, amount, channel) values (v_code, v_me, p_item, v_price, p_channel) returning * into o;
  end if;
  return jsonb_build_object('id', o.id, 'code', o.code, 'item_id', o.item_id, 'amount', o.amount, 'channel', o.channel, 'claimed_at', o.claimed_at);
end;
$$;

create or replace function public.gm_pay_codes()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(c order by c.channel, c.amount nulls first), '[]') from public.pay_codes c);
end;
$$;

-- 上传 / 替换 / 停用收款码：p_amount 为空 = 通用码
create or replace function public.gm_pay_code_save(p_channel text, p_amount numeric, p_image text, p_active boolean)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_channel not in ('wechat', 'alipay') then raise exception 'bad_channel' using errcode = '22023'; end if;
  if p_image is null then
    update public.pay_codes set active = coalesce(p_active, active) where channel = p_channel and amount is not distinct from p_amount;
    if not found then raise exception 'not_found'; end if;
  elsif p_amount is null then
    insert into public.pay_codes (channel, amount, image, active) values (p_channel, null, p_image, coalesce(p_active, true))
    on conflict (channel) where amount is null do update set image = excluded.image, active = excluded.active, created_at = now();
  else
    insert into public.pay_codes (channel, amount, image, active) values (p_channel, p_amount, p_image, coalesce(p_active, true))
    on conflict (channel, amount) do update set image = excluded.image, active = excluded.active, created_at = now();
  end if;
  perform duanlian_private.gm_write('pay_code', null, format('%s %s', p_channel, coalesce('¥' || trim_scale(p_amount)::text, '通用码')),
    jsonb_build_object('channel', p_channel, 'amount', p_amount, 'active', p_active, 'image', p_image is not null));
end;
$$;

-- 优惠：p_sale = 优惠价（元），或 p_pct = 按原价的百分比（80 = 八折）；p_until 为空 = 不限时；两者都为空 = 取消优惠
create or replace function public.gm_item_sale(p_ids text[], p_sale numeric, p_pct integer, p_until timestamptz, p_reason text)
returns integer language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_n integer;
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_ids is null or cardinality(p_ids) = 0 then raise exception 'no_items' using errcode = '22023'; end if;
  if p_sale is not null and (p_sale <= 0 or p_sale > 9999) then raise exception 'bad_price' using errcode = '22023'; end if;
  if p_pct is not null and (p_pct < 1 or p_pct > 99) then raise exception 'bad_pct' using errcode = '22023'; end if;
  if p_until is not null and p_until <= now() then raise exception 'bad_until' using errcode = '22023'; end if;
  update public.shop_items s set
    sale_cny = case when p_sale is not null then round(p_sale, 2)
                    when p_pct is not null then greatest(0.01, round(s.price_cny * p_pct / 100.0, 2)) end,
    sale_until = case when p_sale is null and p_pct is null then null else p_until end
  where s.id = any(p_ids) and (p_pct is null or p_sale is not null or s.price_cny is not null);
  get diagnostics v_n = row_count;
  perform duanlian_private.gm_write('item_sale', null, v_reason,
    jsonb_build_object('items', to_jsonb(p_ids), 'sale', p_sale, 'pct', p_pct, 'until', p_until, 'count', v_n));
  return v_n;
end;
$$;

-- 后台商品目录带上优惠（其余同 20261203000000_qrpay.sql）
create or replace function public.gm_catalog()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name, 'descr', s.descr,
      'price_coins', s.price_coins, 'price_cny', s.price_cny, 'sale_cny', s.sale_cny, 'sale_until', s.sale_until, 'sort', s.sort, 'active', s.active,
      'owners', (select count(*) from public.inventory i where i.item_id = s.id)) order by s.sort, s.id), '[]')
    from public.shop_items s);
end;
$$;

revoke all on function public.gm_item_sale(text[], numeric, integer, timestamptz, text) from public, anon;
grant execute on function public.gm_item_sale(text[], numeric, integer, timestamptz, text) to authenticated;

notify pgrst, 'reload schema';

commit;
