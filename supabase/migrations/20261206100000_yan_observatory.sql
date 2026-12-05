begin;

insert into public.shop_items (id, kind, name, descr, price_cny, sort, active)
values ('SHOP_YAN_OBSERVATORY', 'bundle', '衍 · 观星台',
  '衍的独立立绘皮肤，含专属动作、招式演出和破链特效。获得后可在英雄页装备。',
  2.99, 110, false)
on conflict (id) do nothing;

alter table public.shop_items drop constraint if exists shop_yan_observatory_price;
alter table public.shop_items add constraint shop_yan_observatory_price
  check (id <> 'SHOP_YAN_OBSERVATORY' or (
    kind = 'bundle' and price_cny is not null and price_cny = 2.99
    and price_coins is null and sale_cny is null
  ));

-- The existing GM upsert supplies a provisional price at insert time.
create or replace function duanlian_private.yan_observatory_catalog_default()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.id = 'SHOP_YAN_OBSERVATORY' then
    new.price_cny := 2.99;
  end if;
  return new;
end;
$$;

revoke all on function duanlian_private.yan_observatory_catalog_default() from public, anon, authenticated;
drop trigger if exists yan_observatory_catalog_default on public.shop_items;
create trigger yan_observatory_catalog_default before insert on public.shop_items
for each row execute function duanlian_private.yan_observatory_catalog_default();

-- The existing manual order RPC keeps its behavior for all other products.
create or replace function duanlian_private.yan_observatory_order_guard()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.item_id <> 'SHOP_YAN_OBSERVATORY' or new.status <> 'open' then
    return new;
  end if;
  if tg_op = 'UPDATE' and (new.item_id, new.channel, new.amount)
     is not distinct from (old.item_id, old.channel, old.amount) then
    return new;
  end if;
  if new.amount <> 2.99 or not exists (
    select 1 from public.pay_codes
    where channel = new.channel and (amount = 2.99 or amount is null) and active
  ) then
    raise exception 'no_code';
  end if;
  return new;
end;
$$;

revoke all on function duanlian_private.yan_observatory_order_guard() from public, anon, authenticated;
drop trigger if exists yan_observatory_order_guard on public.pay_orders;
create trigger yan_observatory_order_guard
before insert or update of item_id, channel, amount on public.pay_orders
for each row execute function duanlian_private.yan_observatory_order_guard();

commit;
