-- 《断链》v4.0：后台游戏配置 + 新角色上线。可以重复运行。
-- 1. public.game_config：带版本号的游戏配置（角色启用与数值、机制参数、决斗场、全局移动、功能开关）。
--    玩家只读 version / data；管理员通过 gm_config_list 读取备注和操作人。保存时生成新版本并记进 gm_log。
--    协议 20 由服务器写入配置版本和快照；进行中和重连的对局继续使用原快照。
-- 2. 联机开局（online_open）和人机战绩（record_cpu_match）放开新角色 CH_SUN / CH_PAN / CH_XIAN / CH_KUI。
begin;

create table if not exists public.game_config (
  version bigint generated always as identity primary key,
  data jsonb not null,
  note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  constraint game_config_data check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 6000)
);
alter table public.game_config enable row level security;
drop policy if exists game_config_read on public.game_config;
create policy game_config_read on public.game_config for select to anon, authenticated using (true);
revoke all on public.game_config from public, anon, authenticated;
grant select (version, data) on public.game_config to anon, authenticated;

create or replace function public.gm_config_save(p_data jsonb, p_reason text)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text; v_ver bigint; v_prev jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  v_reason := duanlian_private.gm_reason(p_reason);
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 6000 then
    raise exception 'invalid_config' using errcode = '22023';
  end if;
  -- 和开局共用锁，保证并发保存时审计的 before 指向上一个版本。
  perform pg_advisory_xact_lock(479887, 20);
  select c.data into v_prev from public.game_config c order by c.version desc limit 1;
  insert into public.game_config (data, note, created_by) values (p_data, v_reason, auth.uid()) returning version into v_ver;
  perform duanlian_private.gm_write('config_save', null, v_reason, jsonb_build_object('version', v_ver, 'before', v_prev, 'after', p_data));
  return v_ver;
end;
$$;

create or replace function public.gm_config_list(p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(jsonb_build_object('version', c.version, 'data', c.data, 'note', c.note, 'created_at', c.created_at,
      'by', (select p.username from public.profiles p where p.id = c.created_by)) order by c.version desc), '[]'::jsonb)
    from (select * from public.game_config order by version desc limit least(greatest(coalesce(p_limit, 20), 1), 100)) c);
end;
$$;

create or replace function duanlian_private.v20_config_snapshot(p_game uuid)
returns jsonb language plpgsql set search_path = pg_catalog as $$
declare
  v_snapshot jsonb;
begin
  perform pg_advisory_xact_lock_shared(479887, 20);
  select jsonb_build_object('cfgv', g.setup->'cfgv', 'cfg', g.setup->'cfg')
    into v_snapshot from duanlian_private.games g
    where g.id = p_game and g.host = auth.uid()
      and g.setup->'protocol' = '20'::jsonb and g.setup ?& array['cfgv', 'cfg'];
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
  if jsonb_typeof(p_setup) is distinct from 'object' or p_setup->'protocol' is distinct from '20'::jsonb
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

-- 旧开局 RPC 继续按原来的规则工作；直接调用它们也必须遵守协议 20 的配置约束。
create or replace function duanlian_private.check_v20_game_config()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_snapshot jsonb := duanlian_private.v20_config_snapshot(new.id);
begin
  if new.setup->'cfgv' is distinct from v_snapshot->'cfgv'
    or new.setup->'cfg' is distinct from v_snapshot->'cfg' then
    raise exception 'invalid game config snapshot' using errcode = '22023';
  end if;
  return new;
end;
$$;
drop trigger if exists check_v20_game_config on duanlian_private.games;
create trigger check_v20_game_config before insert on duanlian_private.games
  for each row when (new.setup->'protocol' = '20'::jsonb)
  execute function duanlian_private.check_v20_game_config();

-- 仅更新现有 RPC 中精确匹配的两处角色名单，保留库里额外的校验、限流和权限。
do $$
declare
  v_sig regprocedure;
  v_def text;
  v_old constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$';
  v_new constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$';
begin
  foreach v_sig in array array[
    'public.online_open(uuid,text,uuid,jsonb)'::regprocedure,
    'public.record_cpu_match(text,text,text,text,integer,integer,text,text)'::regprocedure
  ] loop
    v_def := pg_get_functiondef(v_sig);
    if cardinality(string_to_array(v_def, v_old)) = 3 and strpos(v_def, v_new) = 0 then
      execute replace(v_def, v_old, v_new);
    elsif cardinality(string_to_array(v_def, v_new)) <> 3 or strpos(v_def, v_old) > 0 then
      raise exception 'Review the character allowlist in % before applying v4.0', v_sig;
    end if;
  end loop;
end;
$$;

revoke all on function public.gm_config_save(jsonb, text), public.gm_config_list(integer) from public, anon;
grant execute on function public.gm_config_save(jsonb, text), public.gm_config_list(integer) to authenticated;
revoke all on function duanlian_private.v20_config_snapshot(uuid), duanlian_private.check_v20_game_config()
  from public, anon, authenticated;
revoke all on function public.room_start_v20(uuid, uuid, jsonb) from public, anon;
grant execute on function public.room_start_v20(uuid, uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
