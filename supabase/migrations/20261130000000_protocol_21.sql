-- 《断链》协议 21（专属键 · 磐举盾）。可以重复运行。
-- 20261129000000 把开局配置快照写死成协议 20，协议 21 的客户端会开不了局。
-- 这里改成「20 及以上」走同一套快照规则（上限 30 和房间表一致），以后再升协议号不用再改库。
-- 发布顺序：先在数据库执行本迁移，再发布协议 21 的客户端；协议 20 的旧客户端照常可用。
begin;

create or replace function duanlian_private.v20_config_snapshot(p_game uuid)
returns jsonb language plpgsql set search_path = pg_catalog as $$
declare
  v_snapshot jsonb;
begin
  perform pg_advisory_xact_lock_shared(479887, 20);
  select jsonb_build_object('cfgv', g.setup->'cfgv', 'cfg', g.setup->'cfg')
    into v_snapshot from duanlian_private.games g
    where g.id = p_game and g.host = auth.uid()
      and case when jsonb_typeof(g.setup->'protocol') = 'number' then (g.setup->>'protocol')::numeric >= 20 else false end
      and g.setup ?& array['cfgv', 'cfg'];
  if found then return v_snapshot; end if;
  select jsonb_build_object('cfgv', c.version, 'cfg', c.data)
    into v_snapshot from public.game_config c order by c.version desc limit 1;
  return coalesce(v_snapshot, '{"cfgv":0,"cfg":null}'::jsonb);
end;
$$;

create or replace function public.room_start_v20(p_room uuid, p_game uuid, p_setup jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_setup jsonb;
begin
  if jsonb_typeof(p_setup) is distinct from 'object'
    or not (case when jsonb_typeof(p_setup->'protocol') = 'number' then (p_setup->>'protocol')::numeric between 20 and 30 else false end)
    or octet_length(p_setup::text) > 8192 then
    raise exception 'invalid game setup' using errcode = '22023';
  end if;
  -- 与原开局入口采用相同的锁顺序：先锁房间，再读配置。
  perform 1 from duanlian_private.rooms where id = p_room and host = auth.uid() for update;
  if not found then raise exception 'room unavailable' using errcode = '42501'; end if;
  v_setup := p_setup || duanlian_private.v20_config_snapshot(p_game);
  perform public.room_start(p_room, p_game, v_setup);
  select setup into strict v_setup from duanlian_private.games where id = p_game and host = auth.uid();
  return v_setup;
end;
$$;

drop trigger if exists check_v20_game_config on duanlian_private.games;
create trigger check_v20_game_config before insert on duanlian_private.games
  for each row when (case when jsonb_typeof(new.setup->'protocol') = 'number' then (new.setup->>'protocol')::numeric >= 20 else false end)
  execute function duanlian_private.check_v20_game_config();

notify pgrst, 'reload schema';

commit;
