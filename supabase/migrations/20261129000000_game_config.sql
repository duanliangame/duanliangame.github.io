-- 《断链》v4.0：后台游戏配置 + 新角色上线。可以重复运行。
-- 1. public.game_config：带版本号的游戏配置（角色启用与数值、机制参数、决斗场、全局移动、功能开关）。
--    所有人只读（游戏启动时读最新一版）；写入只能经 gm_config_save（管理员、必填原因、记进 gm_log），每次保存都是新的一版，旧版留着可回滚。
--    联机开局时房主把当时的配置快照放进 setup.cfg，双方按同一份规则开打，所以中途改配置不会让对局不同步。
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
revoke all on public.game_config from anon, authenticated;
grant select on public.game_config to anon, authenticated;

create or replace function public.gm_config_save(p_data jsonb, p_reason text)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text; v_ver bigint; v_prev jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  v_reason := duanlian_private.gm_reason(p_reason);
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text) > 6000 then
    raise exception 'invalid_config' using errcode = '22023';
  end if;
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

create or replace function public.online_open(p_game uuid, p_code text, p_guest uuid, p_setup jsonb)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'online_open', 12);
  if p_game is null or p_guest is null or p_guest = me or p_code is null or p_code !~ '^[0-9]{4}$'
    or jsonb_typeof(p_setup) is distinct from 'object' or octet_length(p_setup::text) > 8192
    or not coalesce((p_setup #>> '{sel,p1}') ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$'
      and (p_setup #>> '{sel,p2}') ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$'
      and (p_setup #>> '{sel,stage}') ~ '^STG_0[1-6]$', false)
  then raise exception 'invalid game setup' using errcode = '22023'; end if;
  insert into duanlian_private.games (id, room_code, host, guest, setup)
    values (p_game, p_code, me, p_guest, p_setup) on conflict (id) do nothing;
  if not exists (select 1 from duanlian_private.games where id = p_game and host = me
                 and guest = p_guest and room_code = p_code and setup = p_setup) then
    raise exception 'game unavailable' using errcode = '42501';
  end if;
  return p_game;
end;
$$;

create or replace function public.record_cpu_match(p_my_char text, p_opp_char text, p_result text,
  p_rounds text, p_hits integer, p_level integer, p_stage text, p_ai text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'cpu_result', 20);
  if not coalesce(p_my_char ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$'
    and p_opp_char ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$'
    and p_stage ~ '^STG_0[1-6]$' and p_rounds ~ '^[0-9]:[0-9]$'
    and p_hits between 0 and 999999 and p_level between 0 and 4
    and char_length(p_ai) <= 24 and p_result in ('win', 'lose', 'draw'), false)
  then raise exception 'invalid CPU record' using errcode = '22023'; end if;
  insert into public.matches (user_id, mode, my_char, opp_char, opp_name, result, rounds, max_hits, max_lv, stage)
    values (me, 'cpu', p_my_char, p_opp_char, '电脑 · ' || p_ai, p_result, p_rounds, p_hits, p_level, p_stage);
end;
$$;

revoke all on function public.gm_config_save(jsonb, text), public.gm_config_list(integer) from public, anon;
grant execute on function public.gm_config_save(jsonb, text), public.gm_config_list(integer) to authenticated;
revoke all on function public.online_open(uuid, text, uuid, jsonb), public.record_cpu_match(text, text, text, text, integer, integer, text, text) from public, anon;
grant execute on function public.online_open(uuid, text, uuid, jsonb), public.record_cpu_match(text, text, text, text, integer, integer, text, text) to authenticated;

notify pgrst, 'reload schema';

commit;
