-- 保留 GM 后续调整和玩家已有库存。组合包不设置支付方案或断链币价格。
insert into public.shop_items (id, kind, name, descr, price_cny, price_coins, sort, active)
values ('SHOP_PORTRAIT_EDITION', 'bundle', '十一人立绘演武包', '十一人全身立绘、动作间帧与专属奥义。可在商城试招。', 1, null, 51, true)
on conflict (id) do nothing;
