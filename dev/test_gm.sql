-- 管理后台（gm_*）数据库测试：psql -v ON_ERROR_STOP=1 -f dev/test_gm.sql（整段回滚，不留数据）
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('6a000001-0000-0000-0000-000000000001', 'gmtest_owner@players.duanlian.game', '{"username":"gmtest_owner","nickname":"站长"}'),
  ('6a000002-0000-0000-0000-000000000002', 'gmtest_admin@players.duanlian.game', '{"username":"gmtest_admin","nickname":"管理"}'),
  ('6a000003-0000-0000-0000-000000000003', 'gmtest_p1@players.duanlian.game', '{"username":"gmtest_p1","nickname":"玩家一"}'),
  ('6a000004-0000-0000-0000-000000000004', 'gmtest_p2@players.duanlian.game', '{"username":"gmtest_p2","nickname":"玩家二"}'),
  ('6a000005-0000-0000-0000-000000000005', 'qa0123456789z@players.duanlian.game', '{"username":"qa0123456789z","nickname":"发布验收"}');
insert into auth.sessions (id, user_id) values (gen_random_uuid(), '6a000003-0000-0000-0000-000000000003'), (gen_random_uuid(), '6a000003-0000-0000-0000-000000000003');
insert into duanlian_private.gm_admins (uid, role) values ('6a000001-0000-0000-0000-000000000001', 'owner') on conflict (uid) do update set role = 'owner';
insert into public.matches (user_id, mode, my_char, opp_char, result) values ('6a000003-0000-0000-0000-000000000003', 'cpu', 'CH_JIN', 'CH_LAN', 'win');

-- 普通玩家什么都调不了
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin
  begin perform public.gm_me(); raise exception 'player passed gm_me'; exception when insufficient_privilege then null; end;
  begin perform public.gm_ban('6a000004-0000-0000-0000-000000000004', 1, 'x'); raise exception 'player banned'; exception when insufficient_privilege then null; end;
  begin perform public.gm_item(array['6a000003-0000-0000-0000-000000000003']::uuid[], 'SHOP_PATRON', 'grant', 'x'); raise exception 'player self-granted'; exception when insufficient_privilege then null; end;
  begin perform * from duanlian_private.gm_log; raise exception 'player read log'; exception when insufficient_privilege then null; end;
  begin perform public.gm_config_save('{}', 'x'); raise exception 'player saved config'; exception when insufficient_privilege then null; end;
  begin perform public.gm_config_list(); raise exception 'player read config history'; exception when insufficient_privilege then null; end;
  begin perform note, created_by from public.game_config; raise exception 'player read config metadata'; exception when insufficient_privilege then null; end;
end $$;
-- 匿名：连函数都没有执行权限
reset role; set local role anon;
do $$ begin
  begin perform public.gm_overview(); raise exception 'anon ran gm'; exception when insufficient_privilege then null; end;
  begin perform public.gm_config_list(); raise exception 'anon read config history'; exception when insufficient_privilege then null; end;
  begin perform public.gm_config_save('{}', 'x'); raise exception 'anon saved config'; exception when insufficient_privilege then null; end;
  begin perform created_at from public.game_config; raise exception 'anon read config metadata'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 站长
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000001-0000-0000-0000-000000000001', true);
do $$
declare r jsonb; u timestamptz;
  v1 bigint; v2 bigint;
  p1 uuid := '6a000003-0000-0000-0000-000000000003'; p2 uuid := '6a000004-0000-0000-0000-000000000004'; adm uuid := '6a000002-0000-0000-0000-000000000002';
begin
  r := public.gm_me(); assert r->>'role' = 'owner', 'me';
  r := public.gm_overview(); assert (r->>'players')::int >= 4, 'overview';
  r := public.gm_players('gmtest_', 'new', 0); assert (r->>'total')::int = 4 and jsonb_array_length(r->'rows') = 4, 'search';
  r := public.gm_players('玩家一', 'rating', 0); assert (r->>'total')::int = 1, 'search nickname';
  r := public.gm_players(p1::text, 'new', 0); assert r->'rows'->0->>'username' = 'gmtest_p1', 'search uuid';

  -- 测试账号（20261207000000_gm_formal.sql）：qa… 自动认定，不进正式列表和统计；可以手动设为 / 恢复；管理员不能设
  r := public.gm_players('qa0123456789z', 'new', 0); assert (r->>'total')::int = 0, 'qa hidden from formal list';
  r := public.gm_players('qa0123456789z', 'new', 0, 'test'); assert (r->>'total')::int = 1 and (r->'rows'->0->>'test')::boolean, 'qa in test scope';
  assert (r->'counts'->>'test')::int >= 1 and (r->'counts'->>'formal')::int >= 4, 'scope counts ' || (r->'counts')::text;
  assert (public.gm_overview()->>'tests')::int >= 1, 'overview counts tests';
  assert (public.gm_player('6a000005-0000-0000-0000-000000000005')->>'test')::boolean, 'player test flag';
  begin perform public.gm_players('', 'new', 0, 'nope'); raise exception 'bad scope accepted'; exception when invalid_parameter_value then null; end;
  assert public.gm_set_test('6a000005-0000-0000-0000-000000000005', false, '其实是真人') = false, 'set formal';
  r := public.gm_players('qa0123456789z', 'new', 0); assert (r->>'total')::int = 1, 'restored qa listed';
  perform public.gm_set_test(p2, true, '小号');
  r := public.gm_players('gmtest_p2', 'new', 0); assert (r->>'total')::int = 0, 'manual test hidden';
  assert exists (select 1 from jsonb_array_elements(public.gm_log(p2, 0)) l where l->>'action' = 'set_test' and (l->'detail'->>'test')::boolean), 'set_test logged';   -- 管理员也读不到私有表，走 gm_log
  begin perform public.gm_set_test('6a000001-0000-0000-0000-000000000001', true, 'x'); raise exception 'admin set as test'; exception when insufficient_privilege then null; end;
  begin perform public.gm_set_test(p2, false, ' '); raise exception 'set_test without reason'; exception when invalid_parameter_value then null; end;
  perform public.gm_set_test(p2, false, '恢复');

  -- 理由必填
  begin perform public.gm_kick(p1, '  '); raise exception 'no reason accepted'; exception when invalid_parameter_value then null; end;

  -- 物品：批量发、重复发跳过、回收清掉佩戴的称号
  r := public.gm_item(array[p1, p2, '6a0000ff-0000-0000-0000-0000000000ff']::uuid[], 'SHOP_PATRON', 'grant', '活动奖励');
  assert (r->>'changed')::int = 2 and (r->>'skipped')::int = 1, 'bulk grant ' || r::text;
  r := public.gm_item(array[p1]::uuid[], 'SHOP_PATRON', 'grant', '再发一次'); assert (r->>'changed')::int = 0, 'dup grant';
  perform public.gm_player_edit(p1, null, null, 'SHOP_PATRON', null, '帮忙佩戴');
  assert (select title from public.profiles where id = p1) = 'SHOP_PATRON', 'title worn';
  r := public.gm_item(array[p1]::uuid[], 'SHOP_PATRON', 'revoke', '发错了'); assert (r->>'changed')::int = 1, 'revoke';
  assert (select title from public.profiles where id = p1) is null, 'title cleared on revoke';
  assert not exists (select 1 from public.inventory where uid = p1), 'inventory gone';
  begin perform public.gm_item(array[p1]::uuid[], 'SHOP_NOPE', 'grant', 'x'); raise exception 'bad item'; exception when raise_exception then if sqlerrm <> 'item_not_found' then raise; end if; end;

  -- 资料
  perform public.gm_player_edit(p1, '改名了', 'CH_LEI', null, 1500, '违规昵称');
  assert (select nickname || avatar || rating from public.profiles where id = p1) = '改名了CH_LEI1500', 'edit';
  begin perform public.gm_player_edit(p1, null, 'CH_NOPE', null, null, 'x'); raise exception 'bad avatar'; exception when check_violation then null; end;
  begin perform public.gm_player_edit(p1, null, null, 'SHOP_DUANLIAN', null, 'x'); raise exception 'unowned shop title'; exception when insufficient_privilege then null; end;

  -- 成就
  perform public.gm_achievement(p1, 'ACH_WIN50', 'grant', '补发');
  assert (select achievements ? 'ACH_WIN50' from public.profiles where id = p1), 'ach grant';
  perform public.gm_player_edit(p1, null, null, 'ACH_WIN50', null, '佩戴');
  perform public.gm_achievement(p1, 'ACH_WIN50', 'revoke', '收回');
  assert (select not (achievements ? 'ACH_WIN50') and title is null from public.profiles where id = p1), 'ach revoke';

  -- 封号 / 解封 / 踢下线
  u := public.gm_ban(p1, 24, '外挂'); assert u > now() + interval '23 hours', 'ban until';
  r := public.gm_player(p1); assert (r->>'banned')::boolean and (r->>'sessions')::int = 0 and jsonb_array_length(r->'log') >= 5, 'banned + kicked ' || r::text;
  u := public.gm_ban(p1, -1, '永久'); assert u = 'infinity', 'perma';
  u := public.gm_ban(p1, 0, '申诉通过'); assert u is null and public.gm_player(p1)->>'banned_until' is null, 'unban';
  begin perform public.gm_ban('6a000001-0000-0000-0000-000000000001', 1, 'x'); raise exception 'self ban'; exception when insufficient_privilege then null; end;
  assert public.gm_kick(p2, '卡房间') = 0, 'kick';

  -- 清战绩
  perform public.gm_reset_record(p1, '刷分');
  assert not exists (select 1 from public.matches where user_id = p1) and (select rating from public.profiles where id = p1) = 1000, 'reset';

  -- 商品
  perform public.gm_item_save('SHOP_GMTEST', 'title', '测试称号', '后台建的', 50, 99, true, '新活动');
  r := public.gm_catalog(); assert r @> '[{"id":"SHOP_GMTEST","price_coins":50}]', 'catalog';
  perform public.gm_item_save('SHOP_GMTEST', 'title', '测试称号', '下架', null, 99, false, '活动结束');
  assert public.gm_catalog() @> '[{"id":"SHOP_GMTEST","active":false}]', 'deactivate';

  -- 公告
  perform public.gm_announce(null, '今晚 10 点维护', 'warn', 2, null);
  r := public.gm_announcements(); assert jsonb_array_length(r) >= 1, 'announcements';

  -- 管理员：站长加一个普通管理员
  perform public.gm_admin_set('gmtest_admin', 'admin', '新同事');
  r := public.gm_admins(); assert jsonb_array_length(r) >= 2, 'admins';
  begin perform public.gm_admin_set('gmtest_owner', '', 'x'); raise exception 'removed self'; exception when insufficient_privilege then null; end;

  r := public.gm_log(null, 0); assert jsonb_array_length(r) >= 15, 'log ' || jsonb_array_length(r);
  r := public.gm_matches(0); assert r ? 'games' and r ? 'rooms', 'matches';

  begin v1 := public.gm_config_save('{}', '  '); raise exception 'config saved without reason'; exception when invalid_parameter_value then null; end;
  begin v1 := public.gm_config_save('[]', 'x'); raise exception 'config array accepted'; exception when invalid_parameter_value then null; end;
  begin
    v1 := public.gm_config_save(jsonb_build_object('x', repeat('断', 2000)), 'x');
    raise exception 'oversized config accepted';
  exception when invalid_parameter_value then null; end;
  v1 := public.gm_config_save('{"v":1,"global":{"HP":1300}}', '初版');
  v2 := public.gm_config_save('{"v":1,"global":{"HP":1400}}', '调生命');
  r := public.gm_config_list(2);
  assert v2 > v1 and (r->1->>'version')::bigint = v1 and r->0 @> jsonb_build_object(
    'version', v2, 'note', '调生命', 'by', 'gmtest_owner'), 'config versions, reason and author';
  r := public.gm_log(null, 0)->0;
  assert r @> jsonb_build_object('action', 'config_save', 'reason', '调生命', 'detail', jsonb_build_object(
    'version', v2, 'after', '{"v":1,"global":{"HP":1400}}'::jsonb))
    and r#>'{detail,before}' = '{"v":1,"global":{"HP":1300}}'::jsonb, 'config audit before and after';
end $$;

-- 普通管理员：能管玩家，不能动管理员名单，也不能封其他管理员
select set_config('request.jwt.claim.sub', '6a000002-0000-0000-0000-000000000002', true);
do $$ begin
  perform public.gm_kick('6a000004-0000-0000-0000-000000000004', '测试');
  begin perform public.gm_admin_set('gmtest_p2', 'admin', 'x'); raise exception 'admin added admin'; exception when insufficient_privilege then null; end;
  begin perform public.gm_ban('6a000001-0000-0000-0000-000000000001', 1, 'x'); raise exception 'admin banned owner'; exception when insufficient_privilege then null; end;
end $$;

-- 公告：玩家只看得到生效中的
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin
  assert (select count(*) from public.announcements where body = '今晚 10 点维护') = 1, 'player sees live announcement';
  begin insert into public.announcements (body) values ('hack'); raise exception 'player posted'; exception when insufficient_privilege then null; end;
end $$;

-- 协议 20 对局使用服务器锁定的配置；版本变动后重试和断线读取仍返回原配置。
do $$
declare
  host uuid := '6a000003-0000-0000-0000-000000000003';
  guest uuid := '6a000004-0000-0000-0000-000000000004';
  owner_id uuid := '6a000001-0000-0000-0000-000000000001';
  game uuid := gen_random_uuid();
  next_game uuid := gen_random_uuid();
  setup jsonb := '{"protocol":20,"seed":1,"D":9,"spar":false,"sel":{"p1":"CH_SUN","p2":"CH_KUI","stage":"STG_01"}}';
  opened jsonb;
  room_id uuid;
  code text;
  version_before bigint;
  version_after bigint;
begin
  select version into version_before from public.game_config order by version desc limit 1;
  assert (select data from public.game_config where version = version_before) = '{"v":1,"global":{"HP":1400}}', 'player config fields';
  opened := public.room_create(false, 20);
  room_id := (opened->>'id')::uuid;
  code := opened->>'code';
  perform set_config('request.jwt.claim.sub', guest::text, true);
  assert public.room_enter(code, room_id, 20)->>'guest' = guest::text, 'protocol 20 guest';
  begin
    perform public.room_start_v20(room_id, game, setup);
    raise exception 'guest started v20 room';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', host::text, true);
  begin
    perform public.room_start(room_id, game, setup);
    raise exception 'v20 opened without authoritative snapshot';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.online_open(game, code, guest, setup || jsonb_build_object('protocol', 20.0, 'cfgv', version_before,
      'cfg', '{"v":1,"global":{"HP":1400},"flags":{"newChars":false}}'::jsonb));
    raise exception 'v20 accepted extra settings from direct caller';
  exception when invalid_parameter_value then null; end;
  opened := public.room_start_v20(room_id, game, setup || '{"cfgv":-1,"cfg":{"global":{"HP":800}}}');
  assert opened = setup || jsonb_build_object('cfgv', version_before, 'cfg', '{"v":1,"global":{"HP":1400}}'::jsonb), 'server pinned current settings';

  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  version_after := public.gm_config_save('{"v":1,"global":{"HP":1600}}', '第二场使用新配置');
  assert public.online_game(game) is null, 'unrelated user read game';

  perform set_config('request.jwt.claim.sub', host::text, true);
  assert public.room_start_v20(room_id, game, setup) = opened, 'retry kept original snapshot';
  assert (public.room_start_v20(room_id, next_game, setup)->>'cfgv')::bigint = version_after, 'new game pinned latest version';
  perform public.record_cpu_match('CH_PAN', 'CH_XIAN', 'win', '2:0', 5, 1, 'STG_01', '测试');
  assert exists (select 1 from public.matches where user_id = host and my_char = 'CH_PAN' and opp_char = 'CH_XIAN'), 'new characters CPU record';

  perform set_config('request.jwt.claim.sub', guest::text, true);
  assert public.online_game(game)->'setup' = opened, 'guest/reconnect received the pinned snapshot';
end $$;
reset role;
-- ---------- 订单提醒（20261206000000_pay_notify.sql）----------
-- 玩家第一次点「我已付款」才推送；只限站长改设置；地址打码（返回值和日志都不含密钥）；暂停 / 每小时上限；推送出错不影响玩家。
-- pg_net 的请求在事务提交后才发出，这里整段回滚，不会真的推送。
update duanlian_private.pay_notify set url = null, enabled = false, win_start = now(), win_count = 0, skipped = 0 where id = 1;
update duanlian_private.pay_auto set enabled = false where id = 1;   -- 自动审批另外测（见下面）
delete from duanlian_private.pay_notify_log;
insert into public.pay_orders (code, uid, item_id, amount, channel) values
  ('900001', '6a000003-0000-0000-0000-000000000003', 'SHOP_PATRON', 30, 'wechat'),
  ('900002', '6a000003-0000-0000-0000-000000000003', 'SHOP_DUANLIAN', 6, 'alipay'),
  ('900003', '6a000004-0000-0000-0000-000000000004', 'SHOP_PATRON', 30, 'wechat'),
  ('900004', '6a000004-0000-0000-0000-000000000004', 'SHOP_DUANLIAN', 6, 'wechat');
set local role anon;
do $$ begin
  begin perform public.gm_pay_pending(); raise exception 'anon read pending orders'; exception when insufficient_privilege then null; end;
  begin perform public.gm_notify_set('', false); raise exception 'anon changed notify'; exception when insufficient_privilege then null; end;
end $$;
reset role; set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin
  perform public.pay_order_claim((select id from public.pay_orders where code = '900001'), '阿甲');   -- 还没设地址：照常成功，不推
  begin perform * from duanlian_private.pay_notify; raise exception 'player read notify settings'; exception when insufficient_privilege then null; end;
  begin perform public.gm_pay_pending(); raise exception 'player read pending orders'; exception when insufficient_privilege then null; end;
  begin perform public.gm_notify_get(); raise exception 'player read notify'; exception when insufficient_privilege then null; end;
  begin perform public.gm_notify_test(); raise exception 'player sent push'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin assert not exists (select 1 from duanlian_private.pay_notify_log), 'no push without url'; end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000001-0000-0000-0000-000000000001', true);
do $$ declare r jsonb; u text; req bigint; begin
  foreach u in array array['http://example.com/x', 'https://127.0.0.1/x', 'https://localhost/hook', 'https://abc.supabase.co/x', 'https://exa mple.com/x', 'https://' || repeat('a', 400) || '.com/x'] loop
    begin perform public.gm_notify_set(u, true); raise exception 'bad url accepted: %', u; exception when invalid_parameter_value then null; end;
  end loop;
  r := public.gm_notify_set('https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=gmtest-secret-k9z', true);
  assert r @> '{"set":true,"enabled":true,"kind":"wecom"}' and r->>'url' = 'https://qyapi.weixin.qq.com/…-k9z', 'masked url ' || r::text;
  assert r::text not like '%secret%', 'url leaked in gm_notify_get';
  r := public.gm_log(null, 0)->0;
  assert r @> '{"action":"notify_set","reason":"开启订单提醒"}' and r::text not like '%secret%', 'notify audit masked ' || r::text;
  r := public.gm_notify_test(); req := (r->>'id')::bigint;
  assert public.gm_notify_result(req)->>'state' in ('pending', 'done'), 'test push queued';
  assert exists (select 1 from net.http_request_queue where id = req) or exists (select 1 from net._http_response where id = req), 'pg_net request';
  begin perform public.gm_notify_result(-1); raise exception 'read a foreign pg_net request'; exception when others then if sqlerrm <> 'not_found' then raise; end if; end;
end $$;
-- 普通管理员：看得到（打码的）设置，不能改、不能发测试
select set_config('request.jwt.claim.sub', '6a000002-0000-0000-0000-000000000002', true);
do $$ declare r jsonb; begin
  r := public.gm_notify_get(); assert r @> '{"set":true,"enabled":true}' and r::text not like '%secret%', 'admin sees masked settings';
  begin perform public.gm_notify_set('', false); raise exception 'admin changed notify'; exception when insufficient_privilege then null; end;
  begin perform public.gm_notify_test(); raise exception 'admin sent test'; exception when insufficient_privilege then null; end;
end $$;
-- 玩家点「我已付款」：第一次推送，再点不重复；点过的旧单（设地址之前点的）再点也不推
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin
  perform public.pay_order_claim((select id from public.pay_orders where code = '900002'), '[点我](http://x) 阿甲');
  perform public.pay_order_claim((select id from public.pay_orders where code = '900002'), '再点一次');
  perform public.pay_order_claim((select id from public.pay_orders where code = '900001'), '旧单再点');
end $$;
reset role;
do $$ declare q record; v_body text; begin
  assert (select count(*) from duanlian_private.pay_notify_log where kind = 'order') = 1, 'one push per first claim';
  assert (select order_code from duanlian_private.pay_notify_log where kind = 'order') = '900002', 'pushed the right order';
  select * into q from net.http_request_queue where id = (select req from duanlian_private.pay_notify_log where kind = 'order');
  if found then   -- 还在队列里（没被 pg_net 取走）时核对内容
    v_body := convert_from(q.body, 'UTF8');
    assert q.url like 'https://qyapi.weixin.qq.com/%' and v_body::jsonb #>> '{text,content}' like '断链 · 新订单待确认 ¥6%订单号：900002%', 'wecom body ' || v_body;
    assert v_body not like '%](http%', 'player text sanitized ' || v_body;
  end if;
end $$;
-- 站长 / 管理员看待确认订单
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000002-0000-0000-0000-000000000002', true);
do $$ declare r jsonb; begin
  r := public.gm_pay_pending();
  assert (r->>'claimed')::int >= 2 and r->'latest' @> '[{"code":"900002"}]' and r->'latest' @> '[{"code":"900001"}]', 'pending ' || r::text;
end $$;
-- 暂停：不推；每小时上限：只计数
select set_config('request.jwt.claim.sub', '6a000001-0000-0000-0000-000000000001', true);
do $$ begin assert public.gm_notify_set(null, false) @> '{"enabled":false,"set":true}', 'paused'; end $$;
select set_config('request.jwt.claim.sub', '6a000004-0000-0000-0000-000000000004', true);
do $$ begin perform public.pay_order_claim((select id from public.pay_orders where code = '900003'), ''); end $$;
reset role;
update duanlian_private.pay_notify set enabled = true, win_count = 30, win_start = now() where id = 1;
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000004-0000-0000-0000-000000000004', true);
do $$ begin perform public.pay_order_claim((select id from public.pay_orders where code = '900004'), ''); end $$;
reset role;
do $$ begin
  assert (select count(*) from duanlian_private.pay_notify_log where kind = 'order') = 1, 'paused / capped orders were pushed';
  assert (select skipped from duanlian_private.pay_notify where id = 1) = 1, 'cap counts skipped pushes';
end $$;
-- ---------- 自动审批（20261208000000_pay_auto.sql）----------
-- 第一次点「我已付款」时审一遍：对得上就发货（订单 paid、道具进背包、到账信、日志记「自动审批」），对不上留给人工、写明哪一条没过；每张订单只审一次。
-- 抽查「对上了」、撤回（收回道具、摘称号、寄信、以后不再自动发）；设置只限站长；玩家读不到审核记录。
update duanlian_private.pay_notify set win_count = 0, skipped = 0, enabled = true where id = 1;
insert into public.shop_items (id, kind, name, descr, price_cny, sort, active) values
  ('SHOP_AUTO_A', 'title', '自动审批甲', '测试', 6, 990, true), ('SHOP_AUTO_B', 'title', '自动审批乙', '测试', 6, 991, true),
  ('SHOP_AUTO_C', 'title', '自动审批丙', '测试', 6, 992, true), ('SHOP_AUTO_D', 'title', '自动审批丁', '测试', 6, 993, true),
  ('SHOP_AUTO_E', 'title', '自动审批戊', '测试', 6, 994, true), ('SHOP_AUTO_BIG', 'title', '自动审批大', '测试', 60, 995, true);
insert into public.pay_codes (channel, amount, image, active) values ('wechat', 6, 'data:image/png;base64,' || repeat('A', 200), true)
  on conflict (channel, amount) do update set active = true;
update public.pay_codes set active = false where channel = 'alipay';
-- 每个账号每天 2 单；全站今天只剩 ¥15 的额度（正式库今天可能已经自动发过）
update duanlian_private.pay_auto set enabled = true, max_amount = 30, user_day = 2, min_seconds = 15, need_note = false, min_age_hours = 0,
  day_total = (select coalesce(sum(amount), 0) from duanlian_private.pay_auto_log where ok and at >= duanlian_private.pay_auto_day()) + 15 where id = 1;
insert into public.inventory (uid, item_id) values ('6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_C');
insert into public.pay_orders (code, uid, item_id, amount, channel, created_at) values
  ('910001', '6a000003-0000-0000-0000-000000000003', 'SHOP_AUTO_A', 6, 'wechat', now() - interval '1 minute'),
  ('910002', '6a000003-0000-0000-0000-000000000003', 'SHOP_AUTO_B', 6, 'wechat', now()),
  ('910003', '6a000003-0000-0000-0000-000000000003', 'SHOP_AUTO_C', 6, 'wechat', now() - interval '1 minute'),
  ('910004', '6a000003-0000-0000-0000-000000000003', 'SHOP_AUTO_D', 6, 'wechat', now() - interval '1 minute'),
  ('910005', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_BIG', 60, 'wechat', now() - interval '1 minute'),
  ('910006', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_A', 6, 'alipay', now() - interval '1 minute'),
  ('910007', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_C', 6, 'wechat', now() - interval '1 minute'),
  ('910008', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_B', 5, 'wechat', now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ declare c text; begin
  foreach c in array array['910001', '910002', '910003', '910004'] loop   -- 按顺序点：第 3 单用完每天 2 单的额度
    perform public.pay_order_claim((select id from public.pay_orders where code = c), '阿甲');
  end loop;
  perform public.pay_order_claim((select id from public.pay_orders where code = '910002'), '再点一次');   -- 再点不重审
  assert (select status from public.pay_orders where code = '910001') = 'paid', 'player sees own order paid';
  begin perform * from duanlian_private.pay_auto_log; raise exception 'player read auto log'; exception when insufficient_privilege then null; end;
  begin perform * from duanlian_private.pay_auto; raise exception 'player read auto settings'; exception when insufficient_privilege then null; end;
  begin perform public.gm_pay_auto_get(); raise exception 'player read auto'; exception when insufficient_privilege then null; end;
  begin perform public.gm_pay_check(array[1::bigint]); raise exception 'player checked'; exception when insufficient_privilege then null; end;
  begin perform public.gm_pay_revoke(1, 'x'); raise exception 'player revoked'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '6a000004-0000-0000-0000-000000000004', true);
do $$ declare c text; begin
  foreach c in array array['910005', '910006', '910007', '910008'] loop
    perform public.pay_order_claim((select id from public.pay_orders where code = c), '');
  end loop;
end $$;
reset role;
do $$
declare p1 uuid := '6a000003-0000-0000-0000-000000000003';
  f text[] := array[]::text[]; r record; q record; v_body text;
begin
  -- 对得上：发货、到账信、日志
  assert (select status from public.pay_orders where code = '910001') = 'paid', 'auto paid';
  assert exists (select 1 from public.inventory where uid = p1 and item_id = 'SHOP_AUTO_A' and out_trade_no = 'QR910001'), 'auto granted';
  assert exists (select 1 from public.mail where recipient = p1 and subject = '到账通知' and body like '订单 910001%' and kind = 'system'), 'auto mail';
  assert exists (select 1 from duanlian_private.gm_log where action = 'pay_auto' and actor_name = '自动审批' and target = p1 and detail->>'order' = '910001'), 'auto logged';
  assert (select status from public.pay_orders where code = '910003') = 'paid', 'second auto order';
  -- 对不上：订单留着，写明原因
  for r in select o.code, o.status, a.ok, a.codes, a.fails from public.pay_orders o left join duanlian_private.pay_auto_log a on a.order_id = o.id where o.code in ('910002', '910004', '910005', '910006', '910007', '910008') loop
    assert r.status = 'open' and r.ok is false and cardinality(r.fails) = cardinality(r.codes) and cardinality(r.codes) > 0, 'manual ' || r.code || ' ' || r::text;
    f := f || (r.code || ':' || array_to_string(r.codes, ','));
  end loop;
  assert (select codes from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910002') = '{fast}', 'too fast ' || f::text;
  assert (select codes @> '{user_day,day_total}' from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910004'), 'daily caps ' || f::text;
  assert (select codes @> '{max}' from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910005'), 'max ' || f::text;
  assert (select codes @> '{code}' from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910006'), 'no code ' || f::text;
  assert (select codes @> '{owned}' from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910007'), 'owned ' || f::text;
  assert (select codes @> '{price}' from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910008'), 'price ' || f::text;
  assert not exists (select 1 from public.inventory where item_id in ('SHOP_AUTO_B', 'SHOP_AUTO_D', 'SHOP_AUTO_BIG')), 'nothing granted for manual orders';
  -- 推送：自动发了的推「已自动发货」，没发的推「待确认」并写原因
  assert (select count(*) from duanlian_private.pay_notify_log where kind = 'order' and order_code like '9100__') = 8, 'one push per first claim';
  select * into q from net.http_request_queue where id = (select req from duanlian_private.pay_notify_log where order_code = '910001');
  if found then
    v_body := convert_from(q.body, 'UTF8');
    assert v_body::jsonb #>> '{text,content}' like '断链 · 已自动发货 ¥6%订单号：910001%撤回%', 'auto push ' || v_body;
  end if;
  select * into q from net.http_request_queue where id = (select req from duanlian_private.pay_notify_log where order_code = '910002');
  if found then
    v_body := convert_from(q.body, 'UTF8');
    assert v_body::jsonb #>> '{text,content}' like '断链 · 新订单待确认 ¥6%没有自动发货：下单 0 秒后就点了「我已付款」%', 'manual push ' || v_body;
  end if;
end $$;
-- 管理员：看审核结果、抽查、撤回；不能改设置
update public.profiles set title = 'SHOP_AUTO_C' where id = '6a000003-0000-0000-0000-000000000003';   -- 玩家挂上自动发的称号，撤回时要摘掉
-- 管理员身份读不到别人的订单 / 背包 / 信件（行级权限），订单号先在这里取好，数据断言放到切回来以后
select set_config('t.o1', (select id::text from public.pay_orders where code = '910001'), true),
  set_config('t.o2', (select id::text from public.pay_orders where code = '910002'), true),
  set_config('t.o3', (select id::text from public.pay_orders where code = '910003'), true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000002-0000-0000-0000-000000000002', true);
do $$ declare r jsonb; v1 bigint := current_setting('t.o1')::bigint; v2 bigint := current_setting('t.o2')::bigint; v3 bigint := current_setting('t.o3')::bigint;
  p1 uuid := '6a000003-0000-0000-0000-000000000003';
begin
  assert v1 is not null and v2 is not null and v3 is not null, 'order ids';
  r := public.gm_pay_orders('auto', 0);
  assert r @> '[{"code":"910001","auto":{"ok":true}}]' and r @> '[{"code":"910003","auto":{"ok":true}}]' and not r @> '[{"code":"910002"}]', 'auto list ' || r::text;
  r := public.gm_pay_orders('open', 0);
  assert r @> '[{"code":"910002","auto":{"ok":false}}]' and jsonb_array_length((select x->'auto'->'fails' from jsonb_array_elements(r) x where x->>'code' = '910002')) = 1, 'manual reasons ' || r::text;
  r := public.gm_pay_pending(); assert (r->>'auto_todo')::int >= 2 and (r->>'auto_on')::boolean, 'pending auto ' || r::text;
  r := public.gm_pay_auto_get(); assert (r->>'today_n')::int >= 2 and (r->>'today_manual')::int >= 6 and (r->>'user_day')::int = 2, 'auto get ' || r::text;
  begin perform public.gm_pay_auto_set(p_enabled => false); raise exception 'admin changed auto'; exception when insufficient_privilege then null; end;
  -- 抽查：对上了
  assert public.gm_pay_check(array[v1]) = 1, 'checked';
  assert public.gm_pay_check(array[v1]) = 0, 'check twice';
  assert not public.gm_pay_orders('auto', 0) @> '[{"code":"910001"}]', 'checked leaves todo list';
  assert public.gm_log(null, 0)->0 @> '{"action":"pay_check"}', 'check logged';
  -- 撤回：收回道具、摘称号、寄信、写日志；原因必填；只能撤回已发货的
  begin perform public.gm_pay_revoke(v3, ' '); raise exception 'revoke without reason'; exception when invalid_parameter_value then null; end;
  r := public.gm_pay_revoke(v3, '账单里没有这笔');
  assert r @> '{"status":"rejected","removed":true}', 'revoke ' || r::text;
  assert public.gm_log(p1, 0)->0 @> '{"action":"pay_revoke","detail":{"auto":true,"removed":true}}', 'revoke logged';
  begin perform public.gm_pay_revoke(v3, 'x'); raise exception 'revoked twice'; exception when raise_exception then if sqlerrm <> 'not_paid' then raise; end if; end;
  begin perform public.gm_pay_revoke(v2, 'x'); raise exception 'revoked open order'; exception when raise_exception then if sqlerrm <> 'not_paid' then raise; end if; end;
  -- 留给人工的单照旧能确认
  r := public.gm_pay_decide(v2, true, null); assert r->>'status' = 'paid', 'manual confirm still works';
end $$;
reset role;
do $$ declare p1 uuid := '6a000003-0000-0000-0000-000000000003'; begin
  assert not exists (select 1 from public.inventory where uid = p1 and item_id = 'SHOP_AUTO_C'), 'item taken back';
  assert exists (select 1 from public.inventory where uid = p1 and item_id = 'SHOP_AUTO_A' and out_trade_no = 'QR910001'), 'checked order keeps its item';
  assert (select title from public.profiles where id = p1) is null, 'title removed';
  assert (select status from public.pay_orders where code = '910003') = 'rejected', 'order rejected';
  assert (select checked_at is not null from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910003'), 'revoked order counts as checked';
  assert exists (select 1 from public.mail where recipient = p1 and subject = '订单已撤回' and body like '订单 910003%账单里没有这笔%'), 'revoke mail';
end $$;
-- 撤回过的账号不再自动发；站长关掉以后不审
reset role;
update duanlian_private.pay_auto set user_day = 50, day_total = 100000 where id = 1;
insert into public.pay_orders (code, uid, item_id, amount, channel, created_at) values
  ('910009', '6a000003-0000-0000-0000-000000000003', 'SHOP_AUTO_E', 6, 'wechat', now() - interval '1 minute'),
  ('910010', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_E', 6, 'wechat', now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin perform public.pay_order_claim((select id from public.pay_orders where code = '910009'), ''); end $$;
select set_config('request.jwt.claim.sub', '6a000001-0000-0000-0000-000000000001', true);
do $$ declare r jsonb; begin
  r := public.gm_pay_orders('open', 0);
  assert (select x->'auto'->'fails'->>0 from jsonb_array_elements(r) x where x->>'code' = '910009') like '%没核对上的订单%', 'history blocks auto ' || r::text;
  begin perform public.gm_pay_auto_set(p_max_amount => 0); raise exception 'bad max accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.gm_pay_auto_set(p_user_day => 0); raise exception 'bad user_day accepted'; exception when invalid_parameter_value then null; end;
  r := public.gm_pay_auto_set(p_enabled => false); assert not (r->>'enabled')::boolean and (r->>'user_day')::int = 50, 'owner disabled ' || r::text;
  assert public.gm_log(null, 0)->0 @> '{"action":"pay_auto_set","reason":"关闭自动审批"}', 'auto set logged';
end $$;
select set_config('request.jwt.claim.sub', '6a000004-0000-0000-0000-000000000004', true);
do $$ begin perform public.pay_order_claim((select id from public.pay_orders where code = '910010'), ''); end $$;
reset role;
do $$ begin
  assert (select status from public.pay_orders where code = '910010') = 'open'
    and not exists (select 1 from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910010'), 'disabled: no review';
end $$;
-- ---------- 付款限时（v5.8，20261209000000_pay_limit.sql）----------
-- 下单（或重新出码）后超过限时 + 60 秒才点「我已付款」的不自动发（slow）；没付的订单再选一次付款方式 = 重新出码，下单时间改成现在；
-- pay_order_create 返回限时秒数和自动审批开没开；限时只有站长能改（1～120 分钟），改了写日志。
update public.pay_orders set status = 'cancelled' where uid = '6a000004-0000-0000-0000-000000000004' and status = 'open';
update duanlian_private.pay_auto set enabled = true, max_minutes = 5, user_day = 50, day_total = 100000, min_seconds = 15, need_note = false, min_age_hours = 0 where id = 1;
insert into public.shop_items (id, kind, name, descr, price_cny, sort, active) values
  ('SHOP_AUTO_F', 'title', '自动审批己', '测试', 6, 996, true), ('SHOP_AUTO_G', 'title', '自动审批庚', '测试', 6, 997, true),
  ('SHOP_AUTO_H', 'title', '自动审批辛', '测试', 6, 998, true);
insert into public.pay_orders (code, uid, item_id, amount, channel, created_at) values
  ('910011', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_F', 6, 'wechat', now() - interval '7 minutes'),
  ('910012', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_G', 6, 'wechat', now() - interval '5 minutes'),
  ('910013', '6a000004-0000-0000-0000-000000000004', 'SHOP_AUTO_H', 6, 'wechat', now() - interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000004-0000-0000-0000-000000000004', true);
do $$ declare r jsonb; begin
  perform public.pay_order_claim((select id from public.pay_orders where code = '910011'), '');   -- 7 分钟 > 5 分钟 + 60 秒
  perform public.pay_order_claim((select id from public.pay_orders where code = '910012'), '');   -- 5 分钟：还在宽限里
  r := public.pay_order_create('SHOP_AUTO_H', 'wechat');   -- 一小时前下的单没付：沿用订单号，重新出码
  assert r->>'code' = '910013' and (r->>'limit_s')::int = 300 and (r->>'auto')::boolean and (r->>'created_at')::timestamptz = now() and r->>'claimed_at' is null, 'reissue ' || r::text;
end $$;
reset role;
do $$ declare f text; begin
  select array_to_string(a.codes, ',') || ' / ' || array_to_string(a.fails, ' | ') into f from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910011';
  assert f like '%slow%' and f like '%下单 7 分钟后才点「我已付款」（限时 5 分钟）%', 'slow ' || coalesce(f, 'no review');
  assert (select status from public.pay_orders where code = '910011') = 'open', 'slow stays manual';
  assert (select not ('slow' = any(a.codes)) from duanlian_private.pay_auto_log a join public.pay_orders o on o.id = a.order_id where o.code = '910012'), 'within limit + grace';
  assert (select created_at = now() and status = 'open' and claimed_at is null from public.pay_orders where code = '910013'), 'reissue resets created_at';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000002-0000-0000-0000-000000000002', true);
do $$ begin
  begin perform public.gm_pay_auto_set(p_max_minutes => 20); raise exception 'admin changed limit'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '6a000001-0000-0000-0000-000000000001', true);
do $$ declare r jsonb; begin
  begin perform public.gm_pay_auto_set(p_max_minutes => 0); raise exception 'limit 0 accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.gm_pay_auto_set(p_max_minutes => 121); raise exception 'limit 121 accepted'; exception when invalid_parameter_value then null; end;
  r := public.gm_pay_auto_set(p_max_minutes => 15); assert (r->>'max_minutes')::int = 15, 'limit set ' || r::text;
  assert (public.gm_pay_auto_get()->>'max_minutes')::int = 15, 'limit get';
  assert public.gm_log(null, 0)->0->'detail'->>'max_minutes' = '15', 'limit logged';
end $$;
reset role;
-- 推送出错 / 自动审批出错（这里把两个函数都换成直接报错）也不能让玩家「我已付款」失败
update duanlian_private.pay_notify set win_count = 0 where id = 1;
create or replace function duanlian_private.pay_notify_send(p_title text, p_text text, p_kind text, p_order text, p_data jsonb)
returns bigint language plpgsql as $$ begin raise exception 'boom'; end $$;
create or replace function duanlian_private.pay_auto_try(p_id bigint)
returns boolean language plpgsql as $$ begin raise exception 'boom'; end $$;
update duanlian_private.pay_auto set enabled = true where id = 1;
insert into public.pay_orders (code, uid, item_id, amount, channel) values ('900005', '6a000003-0000-0000-0000-000000000003', 'SHOP_GMTEST', 1, 'wechat');
set local role authenticated;
select set_config('request.jwt.claim.sub', '6a000003-0000-0000-0000-000000000003', true);
do $$ begin
  perform public.pay_order_claim((select id from public.pay_orders where code = '900005'), '');
  assert (select claimed_at from public.pay_orders where code = '900005') is not null, 'claim survived a push / auto error';
  assert (select status from public.pay_orders where code = '900005') = 'open', 'auto error leaves the order to a human';
end $$;
reset role;
select 'gm tests passed' as result;
rollback;
