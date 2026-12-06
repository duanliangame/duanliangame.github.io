-- 《断链》后端 v2（含好友 · 好友切磋）· 完整建库及 v1 / v1.1 升级脚本
-- 用法：Supabase 项目 → SQL Editor → New query → 整段粘贴 → Run。可以重复运行。

begin;

-- 支持全新项目，也保留 v1 资料和历史。
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  nickname text not null default '无名',
  avatar text not null default 'CH_JIN',
  title text,
  stats jsonb not null default '{}'::jsonb,
  achievements jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,16}$'),
  constraint profiles_nickname_len check (char_length(nickname) between 1 and 12)
);
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles for select using (true);
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- 2. 注册时自动建资料（账号名、昵称、头像来自注册时填写的内容）
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  insert into public.profiles (id, username, nickname, avatar)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), new.raw_user_meta_data ->> 'username', '无名'), 12),
    case when new.raw_user_meta_data ->> 'avatar' ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$' then new.raw_user_meta_data ->> 'avatar' else 'CH_JIN' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 3. 对战记录（客户端仅可读取自己的记录）
create table if not exists public.matches (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode text not null,
  my_char text,
  opp_char text,
  opp_id uuid,
  opp_name text,
  result text not null check (result in ('win', 'lose', 'draw')),
  rounds text,
  max_hits int,
  max_lv int,
  stage text,
  created_at timestamptz not null default now()
);
alter table public.matches enable row level security;
drop policy if exists "matches_select_own" on public.matches;
create policy "matches_select_own" on public.matches for select using (auth.uid() = user_id);
drop policy if exists "matches_insert_own" on public.matches;
create index if not exists matches_user_time on public.matches (user_id, created_at desc);


alter table public.matches add column if not exists verified boolean not null default false;
alter table public.matches add column if not exists game_id uuid;
create unique index if not exists matches_verified_game_user on public.matches (game_id, user_id) where verified;
create index if not exists matches_verified_user on public.matches (user_id) where verified;

-- v1 的累计值由客户端写入，首次升级时从可信数据重新起算。
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'profiles' and column_name = 'rating') then
    alter table public.profiles add column rating integer not null default 1000;
    update public.profiles set stats = '{}', achievements = '{}';
  end if;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass
                 and conname = 'profiles_cosmetics_format') then
    alter table public.profiles add constraint profiles_cosmetics_format check (
      avatar ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$' and
      (title is null or title ~ '^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$')
    ) not valid;
    update public.profiles set avatar = case when avatar ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$' then avatar else 'CH_JIN' end,
      title = case when title ~ '^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$' then title end
    where avatar !~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$'
       or title !~ '^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$';
    alter table public.profiles validate constraint profiles_cosmetics_format;
  end if;
end;
$$;

create or replace function public.touch_duanlian_profile()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists touch_duanlian_profile on public.profiles;
create trigger touch_duanlian_profile before update on public.profiles
  for each row execute function public.touch_duanlian_profile();

revoke all on public.profiles, public.matches from public, anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (nickname, avatar, title) on public.profiles to authenticated;
grant select on public.matches to authenticated;
revoke all on function public.handle_new_user(), public.touch_duanlian_profile() from public, anon, authenticated;

create schema if not exists duanlian_private;
revoke all on schema duanlian_private from public, anon, authenticated;

create table if not exists duanlian_private.rpc_limits (
  uid uuid references auth.users on delete cascade,
  route text,
  bucket timestamptz not null,
  calls integer not null,
  primary key (uid, route)
);
create table if not exists duanlian_private.games (
  id uuid primary key,
  room_code text not null,
  host uuid not null references public.profiles on delete cascade,
  guest uuid not null references public.profiles on delete cascade,
  setup jsonb not null,
  opened_at timestamptz not null default now(),
  first_report_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'disputed', 'verified', 'expired')),
  check (host <> guest)
);
create table if not exists duanlian_private.reports (
  game_id uuid references duanlian_private.games on delete cascade,
  uid uuid references public.profiles on delete cascade,
  frames integer not null,
  final_hash bigint not null,
  winner_slot integer not null,
  summary jsonb not null,
  primary key (game_id, uid)
);
create table if not exists duanlian_private.mm_queue (
  uid uuid primary key references public.profiles on delete cascade,
  rating integer not null,
  enqueued_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  assignment jsonb,
  assigned_at timestamptz
);
create index if not exists mm_queue_rating on duanlian_private.mm_queue (rating, enqueued_at)
  where assignment is null;
alter table duanlian_private.rpc_limits enable row level security;
alter table duanlian_private.games enable row level security;
alter table duanlian_private.reports enable row level security;
alter table duanlian_private.mm_queue enable row level security;

create or replace function duanlian_private.check_limit(p_uid uuid, p_route text, p_max integer)
returns void language plpgsql set search_path = pg_catalog as $$
declare
  v_bucket timestamptz := date_trunc('minute', clock_timestamp());
begin
  if p_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  insert into duanlian_private.rpc_limits as l (uid, route, bucket, calls)
    values (p_uid, p_route, v_bucket, 1)
    on conflict (uid, route) do update set bucket = excluded.bucket,
      calls = case when l.bucket = excluded.bucket then l.calls + 1 else 1 end
    where l.bucket <> excluded.bucket or l.calls < p_max;
  if not found then raise exception 'rate limit exceeded'; end if;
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
    or not coalesce((p_setup #>> '{sel,p1}') ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$'
      and (p_setup #>> '{sel,p2}') ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$'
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

create or replace function public.online_game(p_game uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  g duanlian_private.games;
begin
  perform duanlian_private.check_limit(me, 'online_game', 60);
  select * into g from duanlian_private.games
    where id = p_game and me in (host, guest) and opened_at > now() - interval '2 hours';
  if not found then return null; end if;
  return jsonb_build_object('code', g.room_code, 'host', g.host, 'guest', g.guest, 'setup', g.setup);
end;
$$;

-- Realtime 私有频道使用 JWT 中的用户 ID 校验参赛资格。
create or replace function public.can_join_duanlian_game(p_topic text)
returns boolean language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  if p_topic is null or p_topic !~ '^duanlian-game:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;
  return exists (select 1 from duanlian_private.games
    where id = substr(p_topic, 15)::uuid and auth.uid() in (host, guest)
      and opened_at > now() - interval '2 hours');
end;
$$;

-- 限制规则阻止其它宽松策略意外开放游戏主题，普通房间及其它主题继续沿用原有策略。
drop policy if exists duanlian_game_guard on realtime.messages;
create policy duanlian_game_guard on realtime.messages as restrictive for all to public
  using (case when (select realtime.topic()) like 'duanlian-game:%'
         then extension = 'broadcast' and (select public.can_join_duanlian_game(realtime.topic())) else true end)
  with check (case when (select realtime.topic()) like 'duanlian-game:%'
         then extension = 'broadcast' and (select public.can_join_duanlian_game(realtime.topic())) else true end);
drop policy if exists duanlian_game_read on realtime.messages;
create policy duanlian_game_read on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select public.can_join_duanlian_game(realtime.topic())));
drop policy if exists duanlian_game_write on realtime.messages;
create policy duanlian_game_write on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and (select public.can_join_duanlian_game(realtime.topic())));

create or replace function duanlian_private.refresh_stats(p_uid uuid)
returns void language plpgsql set search_path = pg_catalog as $$
declare
  s jsonb;
  a jsonb;
begin
  with selected as (
    select * from public.matches where user_id = p_uid and verified
  ), chars as (
    select my_char, count(*) as g, count(*) filter (where result = 'win') as w from selected group by my_char
  ), totals as (
    select count(*) as games, count(*) filter (where result = 'win') as wins,
      count(*) filter (where result = 'lose') as losses, count(*) filter (where result = 'draw') as draws,
      coalesce(max(max_hits), 0) as hits, coalesce(max(max_lv), 0) as lv from selected
  )
  select jsonb_build_object('games', games, 'wins', wins, 'losses', losses, 'draws', draws,
    'onG', games, 'onW', wins, 'maxHits', hits, 'maxLv', lv, 'chars',
    coalesce((select jsonb_object_agg(my_char, jsonb_build_object('g', g, 'w', w)) from chars), '{}')),
    coalesce((select jsonb_object_agg(id, true) from (values
      ('ACH_FIRST', games >= 1), ('ACH_WIN1', wins >= 1), ('ACH_WIN10', wins >= 10),
      ('ACH_WIN50', wins >= 50), ('ACH_G100', games >= 100), ('ACH_HIT10', hits >= 10),
      ('ACH_HIT25', hits >= 25), ('ACH_LV3', lv >= 3), ('ACH_LV4', lv >= 4),
      ('ACH_ON1', wins >= 1), ('ACH_ON10', wins >= 10),
      ('ACH_ALL', (select count(*) from chars where w > 0) = 7)
    ) as unlocked(id, earned) where earned), '{}')
  into s, a from totals;
  update public.profiles set stats = s, achievements = achievements || a where id = p_uid;
end;
$$;

create or replace function duanlian_private.result_info(p_uid uuid, p_status text)
returns jsonb language sql set search_path = pg_catalog as $$
  select jsonb_build_object('status', p_status, 'stats', stats, 'achievements', achievements, 'rating', rating)
  from public.profiles where id = p_uid;
$$;

create or replace function public.submit_online_result(p_game uuid, p_frames integer, p_final_hash bigint, p_winner_slot integer, p_summary jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  g duanlian_private.games;
  r duanlian_private.reports;
  n integer;
  player jsonb;
  h_rating integer;
  g_rating integer;
  delta integer;
begin
  perform duanlian_private.check_limit(me, 'online_result', 45);
  select * into g from duanlian_private.games where id = p_game and me in (host, guest) for update;
  if not found then raise exception 'game unavailable' using errcode = '42501'; end if;
  -- 好友切磋不计战绩、不改段位分。
  if coalesce(g.setup ->> 'spar', 'false') = 'true' then return duanlian_private.result_info(me, 'unrated'); end if;

  if g.status <> 'pending' then return duanlian_private.result_info(me, g.status); end if;
  if g.opened_at <= now() - interval '2 hours' or g.first_report_at <= now() - interval '10 minutes' then
    update duanlian_private.games set status = 'expired' where id = p_game;
    return duanlian_private.result_info(me, 'expired');
  end if;

  if p_frames is null or p_frames not between 1 and 432000 or p_final_hash is null or p_final_hash not between 0 and 4294967295
    or p_winner_slot is null or p_winner_slot not between -1 and 1 or jsonb_typeof(p_summary) is distinct from 'array'
    or octet_length(p_summary::text) > 2048
  then raise exception 'invalid result' using errcode = '22023'; end if;
  if jsonb_array_length(p_summary) <> 2 then raise exception 'invalid summary' using errcode = '22023'; end if;
  for n in 0..1 loop
    player := p_summary -> n;
    if not coalesce(jsonb_typeof(player) = 'object'
      and jsonb_typeof(player -> 'rounds') = 'number' and (player ->> 'rounds') ~ '^[0-9]$'
      and jsonb_typeof(player -> 'hits') = 'number' and (player ->> 'hits') ~ '^[0-9]{1,6}$'
      and jsonb_typeof(player -> 'level') = 'number' and (player ->> 'level') ~ '^[0-4]$', false)
    then raise exception 'invalid player summary' using errcode = '22023'; end if;
  end loop;
  if sign((p_summary #>> '{0,rounds}')::int - (p_summary #>> '{1,rounds}')::int)
     <> (case p_winner_slot when 0 then 1 when 1 then -1 else 0 end)
  then raise exception 'winner does not match rounds' using errcode = '22023'; end if;

  -- 每个参赛者的第一份报告固定。对同一局的并发请求由游戏行锁串行处理。
  insert into duanlian_private.reports (game_id, uid, frames, final_hash, winner_slot, summary)
    values (p_game, me, p_frames, p_final_hash, p_winner_slot, p_summary) on conflict do nothing;
  if not found then return duanlian_private.result_info(me, 'pending'); end if;
  update duanlian_private.games set first_report_at = coalesce(first_report_at, now()) where id = p_game;
  select * into r from duanlian_private.reports where game_id = p_game and uid <> me;
  if not found then return duanlian_private.result_info(me, 'pending'); end if;

  if (r.frames, r.final_hash, r.winner_slot, r.summary) is distinct from (p_frames, p_final_hash, p_winner_slot, p_summary) then
    update duanlian_private.games set status = 'disputed' where id = p_game;
    return duanlian_private.result_info(me, 'disputed');
  end if;

  -- 两局共享一名玩家时，按 UUID 顺序锁资料，Elo 和累计值基于已提交的最新状态。
  perform id from public.profiles where id in (g.host, g.guest) order by id for update;
  select rating into h_rating from public.profiles where id = g.host;
  select rating into g_rating from public.profiles where id = g.guest;
  delta := round(32 * ((case p_winner_slot when 0 then 1.0 when 1 then 0.0 else 0.5 end)
    - 1.0 / (1.0 + power(10.0, (g_rating - h_rating) / 400.0))));

  insert into public.matches (user_id, mode, my_char, opp_char, opp_id, opp_name, result, rounds, max_hits, max_lv, stage, verified, game_id)
  select x.uid, 'online', g.setup #>> array['sel', x.mine], g.setup #>> array['sel', x.theirs], x.opponent, p.nickname,
    case when p_winner_slot = -1 then 'draw' when p_winner_slot = x.slot then 'win' else 'lose' end,
    concat(p_summary -> x.slot ->> 'rounds', ':', p_summary -> (1 - x.slot) ->> 'rounds'),
    (p_summary -> x.slot ->> 'hits')::int, (p_summary -> x.slot ->> 'level')::int, g.setup #>> '{sel,stage}', true, p_game
  from (values (g.host, g.guest, 0, 'p1', 'p2'), (g.guest, g.host, 1, 'p2', 'p1')) as x(uid, opponent, slot, mine, theirs)
  join public.profiles p on p.id = x.opponent;

  update public.profiles set rating = case when id = g.host then h_rating + delta else g_rating - delta end
    where id in (g.host, g.guest);
  perform duanlian_private.refresh_stats(g.host);
  perform duanlian_private.refresh_stats(g.guest);
  update duanlian_private.games set status = 'verified' where id = p_game;
  return duanlian_private.result_info(me, 'verified');
end;
$$;

create or replace function public.record_cpu_match(p_my_char text, p_opp_char text, p_result text,
  p_rounds text, p_hits integer, p_level integer, p_stage text, p_ai text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'cpu_result', 20);
  if not coalesce(p_my_char ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$'
    and p_opp_char ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$'
    and p_stage ~ '^STG_0[1-6]$' and p_rounds ~ '^[0-9]:[0-9]$'
    and p_hits between 0 and 999999 and p_level between 0 and 4
    and char_length(p_ai) <= 24 and p_result in ('win', 'lose', 'draw'), false)
  then raise exception 'invalid CPU record' using errcode = '22023'; end if;
  insert into public.matches (user_id, mode, my_char, opp_char, opp_name, result, rounds, max_hits, max_lv, stage)
    values (me, 'cpu', p_my_char, p_opp_char, '电脑 · ' || p_ai, p_result, p_rounds, p_hits, p_level, p_stage);
end;
$$;

create or replace function public.mm_join()
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'mm_join', 15);
  perform pg_advisory_xact_lock(479887002);
  insert into duanlian_private.mm_queue as q (uid, rating) select me, rating from public.profiles where id = me
    on conflict (uid) do update set seen_at = now(), rating = excluded.rating,
      enqueued_at = case when q.seen_at > now() - interval '8 seconds' and q.assignment is null then q.enqueued_at else now() end,
      assignment = null, assigned_at = null;
end;
$$;

create or replace function public.mm_leave()
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.check_limit(auth.uid(), 'mm_leave', 15);
  perform pg_advisory_xact_lock(479887002);
  delete from duanlian_private.mm_queue where uid = auth.uid();
end;
$$;

create or replace function public.mm_poll()
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  mine duanlian_private.mm_queue;
  other duanlian_private.mm_queue;
  pair uuid := gen_random_uuid();
  code text := (1000 + floor(random() * 9000)::integer)::text;
  am_host boolean;
  assigned jsonb;
begin
  perform duanlian_private.check_limit(me, 'mm_poll', 55);
  perform pg_advisory_xact_lock(479887002);
  delete from duanlian_private.mm_queue where
    (assignment is null and seen_at <= now() - interval '8 seconds') or assigned_at <= now() - interval '15 seconds';
  update duanlian_private.mm_queue set seen_at = now() where uid = me returning * into mine;
  if not found then return jsonb_build_object('status', 'idle'); end if;
  if mine.assignment is not null then return mine.assignment; end if;
  select * into other from duanlian_private.mm_queue q
    where q.uid <> me and q.assignment is null and abs(q.rating - mine.rating) <=
      100 + 100 * floor(greatest(extract(epoch from now() - q.enqueued_at), extract(epoch from now() - mine.enqueued_at)) / 10)
    order by abs(q.rating - mine.rating), q.enqueued_at, q.uid limit 1;
  if not found then return jsonb_build_object('status', 'searching'); end if;

  am_host := (mine.enqueued_at, mine.uid) < (other.enqueued_at, other.uid);
  assigned := jsonb_build_object('status', 'matched', 'pair', pair, 'code', code, 'host', am_host, 'peer', other.uid);
  update duanlian_private.mm_queue set assignment = assigned, assigned_at = now() where uid = me;
  update duanlian_private.mm_queue set assignment = assigned || jsonb_build_object('host', not am_host, 'peer', me),
    assigned_at = now() where uid = other.uid;
  return assigned;
end;
$$;

-- 好友：本人发请求，对方同意，双方都能删除。客户端只能写这几个列。
create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null default auth.uid() references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  constraint friendships_not_self check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee);
alter table public.friendships enable row level security;
drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own" on public.friendships for select using (auth.uid() in (requester, addressee));
drop policy if exists "friendships_insert_request" on public.friendships;
create policy "friendships_insert_request" on public.friendships for insert with check (auth.uid() = requester and status = 'pending');
drop policy if exists "friendships_accept" on public.friendships;
create policy "friendships_accept" on public.friendships for update using (auth.uid() = addressee) with check (auth.uid() = addressee and status = 'accepted');
drop policy if exists "friendships_delete_own" on public.friendships;
create policy "friendships_delete_own" on public.friendships for delete using (auth.uid() in (requester, addressee));
create or replace function duanlian_private.friend_request_limit()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.check_limit(auth.uid(), 'friend_request', 20);
  return new;
end;
$$;
drop trigger if exists friendships_limit on public.friendships;
create trigger friendships_limit before insert on public.friendships
  for each row execute function duanlian_private.friend_request_limit();
revoke all on public.friendships from public, anon, authenticated;
grant select, delete on public.friendships to authenticated;
grant insert (requester, addressee) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
revoke all on function duanlian_private.friend_request_limit() from public, anon, authenticated;

create or replace view public.duanlian_leaderboard as
select row_number() over (order by rating desc, (stats ->> 'onW')::bigint desc, id) as rank,
  nickname, avatar, rating, (stats ->> 'onG')::bigint as games, (stats ->> 'onW')::bigint as wins,
  round(100.0 * (stats ->> 'onW')::bigint / nullif((stats ->> 'onG')::bigint, 0), 1) as win_rate
from public.profiles
where (stats ->> 'onG')::bigint > 0
order by rank limit 100;
revoke all on public.duanlian_leaderboard from public, anon, authenticated;
grant select on public.duanlian_leaderboard to anon, authenticated;

revoke all on function public.online_open(uuid, text, uuid, jsonb), public.online_game(uuid),
  public.can_join_duanlian_game(text), public.submit_online_result(uuid, integer, bigint, integer, jsonb),
  public.record_cpu_match(text, text, text, text, integer, integer, text, text),
  public.mm_join(), public.mm_leave(), public.mm_poll() from public, anon, authenticated;
grant execute on function public.online_open(uuid, text, uuid, jsonb), public.online_game(uuid),
  public.can_join_duanlian_game(text), public.submit_online_result(uuid, integer, bigint, integer, jsonb),
  public.record_cpu_match(text, text, text, text, integer, integer, text, text),
  public.mm_join(), public.mm_leave(), public.mm_poll() to authenticated;
-- 匿名私有订阅也需要评估限制策略。此函数只按 auth.uid() 返回布尔值。
grant execute on function public.can_join_duanlian_game(text) to anon;

notify pgrst, 'reload schema';
commit;

-- 《断链》v1.4：服务器分配房号、控制房间席位并保存邀请。
begin;

alter table duanlian_private.mm_queue add column if not exists protocol integer not null default 13;

create table if not exists duanlian_private.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{4}$'),
  host uuid not null unique references public.profiles on delete cascade,
  guest uuid references public.profiles on delete set null,
  invited uuid references public.profiles on delete set null,
  invite_until timestamptz,
  spar boolean not null default false,
  matched boolean not null default false,
  host_until timestamptz not null default now() + interval '90 seconds',
  guest_until timestamptz,
  check (host <> guest),
  check (host <> invited)
);
create index if not exists rooms_host_until on duanlian_private.rooms (host_until);
create index if not exists rooms_invited on duanlian_private.rooms (invited) where invited is not null;
alter table duanlian_private.rooms enable row level security;

create or replace function duanlian_private.are_friends(a uuid, b uuid)
returns boolean language sql stable set search_path = pg_catalog as $$
  select exists (select 1 from public.friendships where least(requester, addressee) = least(a, b)
    and greatest(requester, addressee) = greatest(a, b) and status = 'accepted' and a is not null and b is not null);
$$;

create or replace function duanlian_private.room_info(r duanlian_private.rooms)
returns jsonb language sql stable set search_path = pg_catalog as $$
  select jsonb_build_object('id', r.id, 'code', r.code, 'host', r.host, 'guest',
    case when r.guest_until > now() then r.guest end, 'spar', r.spar, 'matched', r.matched);
$$;

create or replace function duanlian_private.make_room(p_id uuid, p_host uuid, p_guest uuid, p_spar boolean)
returns duanlian_private.rooms language plpgsql set search_path = pg_catalog as $$
declare
  r duanlian_private.rooms;
  candidate text;
begin
  perform pg_advisory_xact_lock(479887003);
  delete from duanlian_private.rooms where host_until <= now() or host = p_host;
  for attempt in 1..32 loop
    candidate := (1000 + floor(random() * 9000)::integer)::text;
    insert into duanlian_private.rooms (id, code, host, guest, guest_until, spar, matched)
      values (p_id, candidate, p_host, p_guest, case when p_guest is not null then now() + interval '90 seconds' end,
        p_spar, p_guest is not null)
      on conflict (code) do nothing returning * into r;
    if found then return r; end if;
  end loop;
  raise exception 'room codes busy';
end;
$$;

create or replace function public.room_create(p_spar boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_create', 12);
  return duanlian_private.room_info(duanlian_private.make_room(gen_random_uuid(), me, null, coalesce(p_spar, false)));
end;
$$;

create or replace function public.room_enter(p_code text, p_room uuid default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'room_enter', 24);
  select * into r from duanlian_private.rooms
    where code = p_code and (p_room is null or id = p_room) and host_until > now() for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if r.host = me then return duanlian_private.room_info(r); end if;
  if r.spar and not duanlian_private.are_friends(me, r.host) then return jsonb_build_object('status', 'friends_only'); end if;
  if r.matched and r.guest is distinct from me then return jsonb_build_object('status', 'full'); end if;
  if r.guest_until > now() and r.guest is distinct from me then return jsonb_build_object('status', 'full'); end if;
  if r.invite_until > now() and r.invited is distinct from me and r.guest is distinct from me then
    return jsonb_build_object('status', 'reserved');
  end if;
  update duanlian_private.rooms set guest = me, guest_until = now() + interval '90 seconds', invited = null, invite_until = null
    where id = r.id returning * into r;
  return duanlian_private.room_info(r);
end;
$$;

create or replace function public.room_touch(p_room uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'room_touch', 24);
  update duanlian_private.rooms set
    host_until = case when host = me then now() + interval '90 seconds' else host_until end,
    guest_until = case when guest = me then now() + interval '90 seconds' else guest_until end
  where id = p_room and host_until > now() and (host = me or (guest = me and guest_until > now()))
  returning * into r;
  if not found then return null; end if;
  return duanlian_private.room_info(r);
end;
$$;

create or replace function public.room_exit(p_room uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_exit', 24);
  delete from duanlian_private.rooms where id = p_room and (host = me or (matched and guest = me));
  if not found then update duanlian_private.rooms set guest = null, guest_until = null where id = p_room and guest = me; end if;
end;
$$;

create or replace function public.room_invite(p_room uuid, p_guest uuid)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_invite', 12);
  update duanlian_private.rooms r set invited = p_guest, invite_until = now() + interval '45 seconds'
    where r.id = p_room and r.host = me and r.host_until > now() and not r.matched
      and p_guest <> me and (r.guest_until is null or r.guest_until <= now())
      and (not r.spar or duanlian_private.are_friends(me, p_guest))
      and exists (select 1 from public.profiles p where p.id = p_guest);
  return found;
end;
$$;

create or replace function public.room_invites()
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_invites', 30);
  return coalesce((select jsonb_agg(to_jsonb(i) order by i.expires desc)
    from (select r.id, r.code, r.spar, r.invite_until as expires, p.id as uid, p.nickname as nick, p.avatar, p.title
      from duanlian_private.rooms r join public.profiles p on p.id = r.host
      where r.invited = me and r.host_until > now() and r.invite_until > now()
        and (not r.spar or duanlian_private.are_friends(me, r.host))
      order by r.invite_until desc limit 8) i), '[]');
end;
$$;

create or replace function public.room_decline(p_room uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.check_limit(auth.uid(), 'room_decline', 24);
  update duanlian_private.rooms set invited = null, invite_until = null
    where id = p_room and invited = auth.uid();
end;
$$;

create or replace function public.room_start(p_room uuid, p_game uuid, p_setup jsonb)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  r duanlian_private.rooms;
begin
  select * into r from duanlian_private.rooms
    where id = p_room and host = auth.uid() and host_until > now() and guest_until > now() for update;
  if not found or (r.spar and not duanlian_private.are_friends(r.host, r.guest))
    or (p_setup -> 'spar') is distinct from to_jsonb(r.spar)
  then raise exception 'room unavailable' using errcode = '42501'; end if;
  return public.online_open(p_game, r.code, r.guest, p_setup);
end;
$$;

create or replace function public.can_join_duanlian_room(p_topic text)
returns boolean language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  if p_topic is null or p_topic !~ '^duanlian-room:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  return exists (select 1 from duanlian_private.rooms
    where id = substr(p_topic, 15)::uuid and host_until > now()
      and (auth.uid() = host or (auth.uid() = guest and guest_until > now())));
end;
$$;

drop policy if exists duanlian_room_guard on realtime.messages;
create policy duanlian_room_guard on realtime.messages as restrictive for all to public
  using (case when (select realtime.topic()) like 'duanlian-room:%'
         then extension in ('broadcast', 'presence') and (select public.can_join_duanlian_room(realtime.topic())) else true end)
  with check (case when (select realtime.topic()) like 'duanlian-room:%'
         then extension in ('broadcast', 'presence') and (select public.can_join_duanlian_room(realtime.topic())) else true end);
drop policy if exists duanlian_room_read on realtime.messages;
create policy duanlian_room_read on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and (select public.can_join_duanlian_room(realtime.topic())));
drop policy if exists duanlian_room_write on realtime.messages;
create policy duanlian_room_write on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and (select public.can_join_duanlian_room(realtime.topic())));

drop function if exists public.mm_join();
create or replace function public.mm_join(p_protocol integer default 13)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'mm_join', 15);
  if p_protocol is null or p_protocol not in (13, 14) then raise exception 'unsupported protocol'; end if;
  perform pg_advisory_xact_lock(479887002);
  insert into duanlian_private.mm_queue as q (uid, rating, protocol) select me, rating, p_protocol from public.profiles where id = me
    on conflict (uid) do update set seen_at = now(), rating = excluded.rating, protocol = excluded.protocol,
      enqueued_at = case when q.protocol = p_protocol and q.seen_at > now() - interval '8 seconds' and q.assignment is null
        then q.enqueued_at else now() end, assignment = null, assigned_at = null;
end;
$$;

drop function if exists public.mm_poll();
create or replace function public.mm_poll(p_protocol integer default 13)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  mine duanlian_private.mm_queue;
  other duanlian_private.mm_queue;
  pair uuid := gen_random_uuid();
  code text := (1000 + floor(random() * 9000)::integer)::text;
  am_host boolean;
  assigned jsonb;
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'mm_poll', 55);
  perform pg_advisory_xact_lock(479887002);
  delete from duanlian_private.mm_queue where
    (assignment is null and seen_at <= now() - interval '8 seconds') or assigned_at <= now() - interval '15 seconds';
  update duanlian_private.mm_queue set seen_at = now() where uid = me and protocol = p_protocol returning * into mine;
  if not found then return jsonb_build_object('status', 'idle'); end if;
  if mine.assignment is not null then return mine.assignment; end if;
  select * into other from duanlian_private.mm_queue q
    where q.uid <> me and q.protocol = p_protocol and q.assignment is null and abs(q.rating - mine.rating) <=
      100 + 100 * floor(greatest(extract(epoch from now() - q.enqueued_at), extract(epoch from now() - mine.enqueued_at)) / 10)
    order by abs(q.rating - mine.rating), q.enqueued_at, q.uid limit 1;
  if not found then return jsonb_build_object('status', 'searching'); end if;

  am_host := (mine.enqueued_at, mine.uid) < (other.enqueued_at, other.uid);
  if p_protocol = 14 then
    r := duanlian_private.make_room(pair, case when am_host then me else other.uid end,
      case when am_host then other.uid else me end, false);
    code := r.code;
  end if;
  assigned := jsonb_build_object('status', 'matched', 'pair', pair, 'code', code, 'host', am_host, 'peer', other.uid);
  update duanlian_private.mm_queue set assignment = assigned, assigned_at = now() where uid = me;
  update duanlian_private.mm_queue set assignment = assigned || jsonb_build_object('host', not am_host, 'peer', me),
    assigned_at = now() where uid = other.uid;
  return assigned;
end;
$$;

revoke all on function public.room_create(boolean), public.room_enter(text, uuid), public.room_touch(uuid),
  public.room_exit(uuid), public.room_invite(uuid, uuid), public.room_invites(), public.room_decline(uuid),
  public.room_start(uuid, uuid, jsonb), public.can_join_duanlian_room(text), public.mm_join(integer), public.mm_poll(integer)
  from public, anon, authenticated;
grant execute on function public.room_create(boolean), public.room_enter(text, uuid), public.room_touch(uuid),
  public.room_exit(uuid), public.room_invite(uuid, uuid), public.room_invites(), public.room_decline(uuid),
  public.room_start(uuid, uuid, jsonb), public.can_join_duanlian_room(text), public.mm_join(integer), public.mm_poll(integer)
  to authenticated;
grant execute on function public.can_join_duanlian_room(text) to anon;

notify pgrst, 'reload schema';
commit;

-- 《断链》v1.7：地面战斗协议 15。现有房间保留协议 14。

begin;

alter table duanlian_private.rooms add column if not exists protocol integer not null default 14
  check (protocol in (14, 15));

create or replace function duanlian_private.room_info(r duanlian_private.rooms)
returns jsonb language sql stable set search_path = pg_catalog as $$
  select jsonb_build_object('id', r.id, 'code', r.code, 'host', r.host, 'guest',
    case when r.guest_until > now() then r.guest end, 'spar', r.spar, 'matched', r.matched, 'protocol', r.protocol);
$$;

create or replace function duanlian_private.make_room(p_id uuid, p_host uuid, p_guest uuid, p_spar boolean, p_protocol integer)
returns duanlian_private.rooms language plpgsql set search_path = pg_catalog as $$
declare
  r duanlian_private.rooms;
begin
  if p_protocol is null or p_protocol not in (14, 15) then raise exception 'unsupported protocol'; end if;
  r := duanlian_private.make_room(p_id, p_host, p_guest, p_spar);
  update duanlian_private.rooms set protocol = p_protocol where id = r.id returning * into r;
  return r;
end;
$$;

create or replace function public.room_create(p_spar boolean, p_protocol integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_create', 12);
  return duanlian_private.room_info(duanlian_private.make_room(gen_random_uuid(), me, null, coalesce(p_spar, false), p_protocol));
end;
$$;

create or replace function public.room_enter(p_code text, p_room uuid, p_protocol integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'room_enter', 24);
  select * into r from duanlian_private.rooms
    where code = p_code and (p_room is null or id = p_room) and host_until > now() for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if r.protocol is distinct from p_protocol then return jsonb_build_object('status', 'version_mismatch'); end if;
  if r.host = me then return duanlian_private.room_info(r); end if;
  if r.spar and not duanlian_private.are_friends(me, r.host) then return jsonb_build_object('status', 'friends_only'); end if;
  if r.matched and r.guest is distinct from me then return jsonb_build_object('status', 'full'); end if;
  if r.guest_until > now() and r.guest is distinct from me then return jsonb_build_object('status', 'full'); end if;
  if r.invite_until > now() and r.invited is distinct from me and r.guest is distinct from me then
    return jsonb_build_object('status', 'reserved');
  end if;
  update duanlian_private.rooms set guest = me, guest_until = now() + interval '90 seconds', invited = null, invite_until = null
    where id = r.id returning * into r;
  return duanlian_private.room_info(r);
end;
$$;

create or replace function public.room_enter(p_code text, p_room uuid default null)
returns jsonb language sql security definer set search_path = pg_catalog as $$
  select public.room_enter(p_code, p_room, 14);
$$;

create or replace function public.room_invites(p_protocol integer)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'room_invites', 30);
  return coalesce((select jsonb_agg(to_jsonb(i) order by i.expires desc)
    from (select r.id, r.code, r.spar, r.invite_until as expires, p.id as uid, p.nickname as nick, p.avatar, p.title
      from duanlian_private.rooms r join public.profiles p on p.id = r.host
      where r.protocol = p_protocol and r.invited = me and r.host_until > now() and r.invite_until > now()
        and (not r.spar or duanlian_private.are_friends(me, r.host))
      order by r.invite_until desc limit 8) i), '[]');
end;
$$;

create or replace function public.room_invites()
returns jsonb language sql security definer set search_path = pg_catalog as $$
  select public.room_invites(14);
$$;

create or replace function public.room_start(p_room uuid, p_game uuid, p_setup jsonb)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  r duanlian_private.rooms;
begin
  select * into r from duanlian_private.rooms
    where id = p_room and host = auth.uid() and host_until > now() and guest_until > now() for update;
  if not found or (r.spar and not duanlian_private.are_friends(r.host, r.guest))
    or coalesce(p_setup -> 'protocol', to_jsonb(14)) is distinct from to_jsonb(r.protocol)
    or (p_setup -> 'spar') is distinct from to_jsonb(r.spar)
  then raise exception 'room unavailable' using errcode = '42501'; end if;
  return public.online_open(p_game, r.code, r.guest, p_setup);
end;
$$;

create or replace function public.mm_join(p_protocol integer default 13)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'mm_join', 15);
  if p_protocol is null or p_protocol not in (13, 14, 15) then raise exception 'unsupported protocol'; end if;
  perform pg_advisory_xact_lock(479887002);
  insert into duanlian_private.mm_queue as q (uid, rating, protocol) select me, rating, p_protocol from public.profiles where id = me
    on conflict (uid) do update set seen_at = now(), rating = excluded.rating, protocol = excluded.protocol,
      enqueued_at = case when q.protocol = p_protocol and q.seen_at > now() - interval '8 seconds' and q.assignment is null
        then q.enqueued_at else now() end, assignment = null, assigned_at = null;
end;
$$;

create or replace function public.mm_poll(p_protocol integer default 13)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  mine duanlian_private.mm_queue;
  other duanlian_private.mm_queue;
  pair uuid := gen_random_uuid();
  code text := (1000 + floor(random() * 9000)::integer)::text;
  am_host boolean;
  assigned jsonb;
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'mm_poll', 55);
  perform pg_advisory_xact_lock(479887002);
  delete from duanlian_private.mm_queue where
    (assignment is null and seen_at <= now() - interval '8 seconds') or assigned_at <= now() - interval '15 seconds';
  update duanlian_private.mm_queue set seen_at = now() where uid = me and protocol = p_protocol returning * into mine;
  if not found then return jsonb_build_object('status', 'idle'); end if;
  if mine.assignment is not null then return mine.assignment; end if;
  select * into other from duanlian_private.mm_queue q
    where q.uid <> me and q.protocol = p_protocol and q.assignment is null and abs(q.rating - mine.rating) <=
      100 + 100 * floor(greatest(extract(epoch from now() - q.enqueued_at), extract(epoch from now() - mine.enqueued_at)) / 10)
    order by abs(q.rating - mine.rating), q.enqueued_at, q.uid limit 1;
  if not found then return jsonb_build_object('status', 'searching'); end if;

  am_host := (mine.enqueued_at, mine.uid) < (other.enqueued_at, other.uid);
  if p_protocol in (14, 15) then
    r := duanlian_private.make_room(pair, case when am_host then me else other.uid end,
      case when am_host then other.uid else me end, false, p_protocol);
    code := r.code;
  end if;
  assigned := jsonb_build_object('status', 'matched', 'pair', pair, 'code', code, 'host', am_host, 'peer', other.uid);
  update duanlian_private.mm_queue set assignment = assigned, assigned_at = now() where uid = me;
  update duanlian_private.mm_queue set assignment = assigned || jsonb_build_object('host', not am_host, 'peer', me),
    assigned_at = now() where uid = other.uid;
  return assigned;
end;
$$;

revoke all on function duanlian_private.make_room(uuid, uuid, uuid, boolean, integer) from public, anon, authenticated;
revoke all on function public.room_create(boolean, integer), public.room_enter(text, uuid, integer),
  public.room_invites(integer) from public, anon, authenticated;
grant execute on function public.room_create(boolean, integer), public.room_enter(text, uuid, integer),
  public.room_invites(integer) to authenticated;

notify pgrst, 'reload schema';

commit;

-- 《断链》v2.0：协议 16（破绽断链 + 新的掉落阶段）。协议号改成区间 14–30，以后改对战规则只需改客户端的 ONLINE_PROTOCOL。
-- 旧客户端（协议 14 / 15）照常可用，只和同协议的玩家匹配、进房。

begin;

alter table duanlian_private.rooms drop constraint if exists rooms_protocol_check;
alter table duanlian_private.rooms add constraint rooms_protocol_check check (protocol between 14 and 30);

create or replace function duanlian_private.make_room(p_id uuid, p_host uuid, p_guest uuid, p_spar boolean, p_protocol integer)
returns duanlian_private.rooms language plpgsql set search_path = pg_catalog as $$
declare
  r duanlian_private.rooms;
begin
  if p_protocol is null or p_protocol not between 14 and 30 then raise exception 'unsupported protocol'; end if;
  r := duanlian_private.make_room(p_id, p_host, p_guest, p_spar);
  update duanlian_private.rooms set protocol = p_protocol where id = r.id returning * into r;
  return r;
end;
$$;

create or replace function public.mm_join(p_protocol integer default 13)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
begin
  perform duanlian_private.check_limit(me, 'mm_join', 15);
  if p_protocol is null or p_protocol not between 13 and 30 then raise exception 'unsupported protocol'; end if;
  perform pg_advisory_xact_lock(479887002);
  insert into duanlian_private.mm_queue as q (uid, rating, protocol) select me, rating, p_protocol from public.profiles where id = me
    on conflict (uid) do update set seen_at = now(), rating = excluded.rating, protocol = excluded.protocol,
      enqueued_at = case when q.protocol = p_protocol and q.seen_at > now() - interval '8 seconds' and q.assignment is null
        then q.enqueued_at else now() end, assignment = null, assigned_at = null;
end;
$$;

create or replace function public.mm_poll(p_protocol integer default 13)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  me uuid := auth.uid();
  mine duanlian_private.mm_queue;
  other duanlian_private.mm_queue;
  pair uuid := gen_random_uuid();
  code text := (1000 + floor(random() * 9000)::integer)::text;
  am_host boolean;
  assigned jsonb;
  r duanlian_private.rooms;
begin
  perform duanlian_private.check_limit(me, 'mm_poll', 55);
  perform pg_advisory_xact_lock(479887002);
  delete from duanlian_private.mm_queue where
    (assignment is null and seen_at <= now() - interval '8 seconds') or assigned_at <= now() - interval '15 seconds';
  update duanlian_private.mm_queue set seen_at = now() where uid = me and protocol = p_protocol returning * into mine;
  if not found then return jsonb_build_object('status', 'idle'); end if;
  if mine.assignment is not null then return mine.assignment; end if;
  select * into other from duanlian_private.mm_queue q
    where q.uid <> me and q.protocol = p_protocol and q.assignment is null and abs(q.rating - mine.rating) <=
      100 + 100 * floor(greatest(extract(epoch from now() - q.enqueued_at), extract(epoch from now() - mine.enqueued_at)) / 10)
    order by abs(q.rating - mine.rating), q.enqueued_at, q.uid limit 1;
  if not found then return jsonb_build_object('status', 'searching'); end if;

  am_host := (mine.enqueued_at, mine.uid) < (other.enqueued_at, other.uid);
  if p_protocol between 14 and 30 then
    r := duanlian_private.make_room(pair, case when am_host then me else other.uid end,
      case when am_host then other.uid else me end, false, p_protocol);
    code := r.code;
  end if;
  assigned := jsonb_build_object('status', 'matched', 'pair', pair, 'code', code, 'host', am_host, 'peer', other.uid);
  update duanlian_private.mm_queue set assignment = assigned, assigned_at = now() where uid = me;
  update duanlian_private.mm_queue set assignment = assigned || jsonb_build_object('host', not am_host, 'peer', me),
    assigned_at = now() where uid = other.uid;
  return assigned;
end;
$$;

notify pgrst, 'reload schema';

commit;

-- 《断链》商城 v1：爱发电收款 + 服务器发货。只卖外观（目前是称号），不影响对战。
-- 商品表 shop_items 公开可读；inventory（已拥有）和 shop_orders（订单）只能看自己的，写入全部由 Edge Function `shop`（service_role）调用 shop_grant 完成。
-- 称号：profiles.title 可以是成就 ACH_* 或商城 SHOP_*；挂 SHOP_* 称号必须已拥有（触发器检查），改接口也挂不上没买的称号。

begin;

create table if not exists public.shop_items (
  id text primary key check (id ~ '^SHOP_[A-Z0-9_]{2,24}$'),
  kind text not null default 'title' check (kind in ('title')),
  name text not null check (char_length(name) between 1 and 12),
  descr text not null default '' check (char_length(descr) <= 60),
  price_cny numeric(8, 2) not null check (price_cny > 0),
  afdian_plan_id text unique,          -- 爱发电「方案」或「商品」的 plan_id / sku_id
  afdian_url text,                     -- 购买链接（爱发电方案页）
  sort integer not null default 0,
  active boolean not null default true
);
alter table public.shop_items enable row level security;
drop policy if exists shop_items_read on public.shop_items;
create policy shop_items_read on public.shop_items for select to anon, authenticated using (active);

create table if not exists public.inventory (
  uid uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  out_trade_no text,
  granted_at timestamptz not null default now(),
  primary key (uid, item_id)
);
alter table public.inventory enable row level security;
drop policy if exists inventory_read_own on public.inventory;
create policy inventory_read_own on public.inventory for select to authenticated using (uid = auth.uid());

create table if not exists public.shop_orders (
  out_trade_no text primary key check (out_trade_no ~ '^[0-9]{10,40}$'),
  uid uuid references auth.users (id) on delete set null,
  item_id text references public.shop_items (id),
  plan_id text,
  amount numeric(10, 2),
  remark text,
  via text not null check (via in ('webhook', 'claim')),
  status text not null check (status in ('granted', 'unclaimed', 'unknown_plan')),
  created_at timestamptz not null default now(),
  granted_at timestamptz
);
alter table public.shop_orders enable row level security;
drop policy if exists shop_orders_read_own on public.shop_orders;
create policy shop_orders_read_own on public.shop_orders for select to authenticated using (uid = auth.uid());

revoke all on public.shop_items, public.inventory, public.shop_orders from public, anon, authenticated;
grant select on public.shop_items to anon, authenticated;
grant select on public.inventory, public.shop_orders to authenticated;
grant all on public.shop_items, public.inventory, public.shop_orders to service_role;

-- 称号格式：成就或商城
alter table public.profiles drop constraint if exists profiles_cosmetics_format;
alter table public.profiles add constraint profiles_cosmetics_format check (
  avatar ~ '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI)$' and
  (title is null
    or title ~ '^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$'
    or title ~ '^SHOP_[A-Z0-9_]{2,24}$')
);

-- 挂商城称号必须已拥有
create or replace function duanlian_private.check_shop_title()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
begin
  if new.title is distinct from old.title and new.title like 'SHOP\_%'
     and not exists (select 1 from public.inventory i where i.uid = new.id and i.item_id = new.title) then
    raise exception 'title not owned' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function duanlian_private.check_shop_title() from public, anon, authenticated;
drop trigger if exists profiles_shop_title on public.profiles;
create trigger profiles_shop_title before update of title on public.profiles
  for each row execute function duanlian_private.check_shop_title();

-- 发货：Edge Function 先向爱发电核实订单（status = 2），再调用这里。按订单号幂等，同一订单只发一次货。
-- p_uid：玩家在游戏里填订单号领取时是本人；webhook 自动发货时为空，从买家留言里的领取码「DL + 用户 ID 前 8 位」找人。
create or replace function public.shop_grant(p_trade text, p_plan text, p_sku text, p_amount numeric, p_remark text, p_uid uuid, p_via text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  prev public.shop_orders;
  it public.shop_items;
  u uuid := p_uid;
  code text;
  ids uuid[];
  st text;
begin
  if p_trade is null or p_trade !~ '^[0-9]{10,40}$' then return jsonb_build_object('ok', false, 'status', 'bad_trade'); end if;
  if p_via not in ('webhook', 'claim') then return jsonb_build_object('ok', false, 'status', 'bad_via'); end if;
  perform pg_advisory_xact_lock(hashtext('duanlian_shop:' || p_trade));

  select * into prev from public.shop_orders where out_trade_no = p_trade;
  if found and prev.status = 'granted' then
    return jsonb_build_object('ok', p_uid is null or prev.uid = p_uid, 'status', case when p_uid is null or prev.uid = p_uid then 'already' else 'taken' end, 'item', prev.item_id);
  end if;

  select * into it from public.shop_items where afdian_plan_id is not null and afdian_plan_id in (p_plan, p_sku) limit 1;
  if u is null then
    code := lower(substring(upper(coalesce(p_remark, '')) from 'DL([0-9A-F]{8})'));
    if code is not null then
      select array_agg(id) into ids from public.profiles where left(replace(id::text, '-', ''), 8) = code;
      if coalesce(array_length(ids, 1), 0) = 1 then u := ids[1]; end if;
    end if;
  end if;
  st := case when it.id is null then 'unknown_plan' when u is null then 'unclaimed' else 'granted' end;

  insert into public.shop_orders as o (out_trade_no, uid, item_id, plan_id, amount, remark, via, status, granted_at)
  values (p_trade, u, it.id, coalesce(nullif(p_plan, ''), p_sku), p_amount, left(coalesce(p_remark, ''), 200), p_via, st, case when st = 'granted' then now() end)
  on conflict (out_trade_no) do update set uid = excluded.uid, item_id = excluded.item_id, via = excluded.via, status = excluded.status, granted_at = excluded.granted_at;

  if st = 'granted' then
    insert into public.inventory (uid, item_id, out_trade_no) values (u, it.id, p_trade) on conflict (uid, item_id) do nothing;
  end if;
  return jsonb_build_object('ok', st = 'granted', 'status', st, 'item', it.id, 'name', it.name);
end;
$$;
revoke all on function public.shop_grant(text, text, text, numeric, text, uuid, text) from public, anon, authenticated;
grant execute on function public.shop_grant(text, text, text, numeric, text, uuid, text) to service_role;

-- 领取限流：每人每分钟最多 6 次（Edge Function 在向爱发电查单前先调用）
create or replace function public.shop_claim_gate(p_uid uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.check_limit(p_uid, 'shop_claim', 6);
end;
$$;
revoke all on function public.shop_claim_gate(uuid) from public, anon, authenticated;
grant execute on function public.shop_claim_gate(uuid) to service_role;

-- 初始商品（价格和爱发电方案由作者在后台改：update public.shop_items set afdian_plan_id = '…', afdian_url = '…', price_cny = … where id = '…'）
insert into public.shop_items (id, name, descr, price_cny, sort, active) values
  ('SHOP_DUANLIAN', '断链者', '支持作者的第一枚称号', 6, 10, true),
  ('SHOP_ZHONGYAN', '终焉行者', '把势推到尽头的人', 12, 20, true),
  ('SHOP_CHAIZHAO', '拆招宗师', '看破每一次出手', 12, 30, true),
  ('SHOP_PATRON', '断链赞助人', '感谢你让断链走得更远', 30, 40, true)
on conflict (id) do nothing;

notify pgrst, 'reload schema';

commit;
-- 《断链》商城 v2：一人付（支付宝）「断链币」积分包。玩家用支付宝买断链币，在商城花断链币解锁称号。
-- 断链币余额由支付宝 / 一人付记账，本库不存余额；Edge Function「shop」用项目凭证查询（/access）和扣减（/consume）。
-- 本库只记：每次解锁的扣减请求（coin_unlocks，一人付幂等编号），每次充值入口（coin_purchases），解锁成功后写 inventory。
-- 同一玩家同一称号：一次只允许一笔扣减在途；扣减确认失败（余额不足等）后才开新的一次（attempt + 1），保证不会重复扣币。

begin;

alter table public.shop_items add column if not exists price_coins integer check (price_coins is null or price_coins between 1 and 99999);
update public.shop_items set price_coins = v.c from (values
  ('SHOP_DUANLIAN', 60), ('SHOP_ZHONGYAN', 120), ('SHOP_CHAIZHAO', 120), ('SHOP_PATRON', 300)
) as v(id, c) where shop_items.id = v.id and shop_items.price_coins is null;

create table if not exists public.coin_unlocks (
  idem_key text primary key check (idem_key ~ '^unlock-[0-9a-f-]{36}-SHOP_[A-Z0-9_]{2,24}-[0-9]{1,6}$'),
  uid uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  attempt integer not null check (attempt >= 1),
  price integer not null check (price >= 1),
  status text not null default 'PENDING' check (status in ('PENDING', 'SUCCEEDED', 'FAILED', 'PROCESSING', 'UNKNOWN')),
  reason_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (uid, item_id, attempt)
);
alter table public.coin_unlocks enable row level security;
drop policy if exists coin_unlocks_read_own on public.coin_unlocks;
create policy coin_unlocks_read_own on public.coin_unlocks for select to authenticated using (uid = auth.uid());

create table if not exists public.coin_purchases (
  idem_key text primary key check (idem_key ~ '^buy-[0-9a-f]{8}-[0-9a-z]{6,40}$'),
  uid uuid not null references auth.users (id) on delete cascade,
  sku_id text,
  status text,
  created_at timestamptz not null default now()
);
alter table public.coin_purchases enable row level security;
drop policy if exists coin_purchases_read_own on public.coin_purchases;
create policy coin_purchases_read_own on public.coin_purchases for select to authenticated using (uid = auth.uid());

revoke all on public.coin_unlocks, public.coin_purchases from public, anon, authenticated;
grant select on public.coin_unlocks, public.coin_purchases to authenticated;
grant all on public.coin_unlocks, public.coin_purchases to service_role;

-- 开始一次解锁：返回 {action, idem_key, price, name}
--   owned    已拥有，不扣
--   resume   有一笔在途（PENDING / PROCESSING / UNKNOWN），用原编号去查或重试，不新开
--   new      新开一笔（首次，或上一笔确认失败）
create or replace function public.shop_unlock_begin(p_uid uuid, p_item text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_item public.shop_items%rowtype;
  v_last public.coin_unlocks%rowtype;
  v_key text;
  v_n integer;
begin
  if p_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  perform duanlian_private.check_limit(p_uid, 'shop_unlock', 10);
  select * into v_item from public.shop_items where id = p_item and active;
  if not found or v_item.price_coins is null then return jsonb_build_object('action', 'bad_item'); end if;
  perform pg_advisory_xact_lock(hashtext('unlock:' || p_uid::text || ':' || p_item));
  if exists (select 1 from public.inventory where uid = p_uid and item_id = p_item) then
    return jsonb_build_object('action', 'owned');
  end if;
  select * into v_last from public.coin_unlocks where uid = p_uid and item_id = p_item order by attempt desc limit 1;
  if found and v_last.status in ('PENDING', 'PROCESSING', 'UNKNOWN') then
    return jsonb_build_object('action', 'resume', 'idem_key', v_last.idem_key, 'price', v_last.price, 'name', v_item.name);
  end if;
  if found and v_last.status = 'SUCCEEDED' then   -- 扣过了但没进库存（不该发生），补发
    insert into public.inventory (uid, item_id, out_trade_no) values (p_uid, p_item, null) on conflict do nothing;
    return jsonb_build_object('action', 'owned');
  end if;
  v_n := coalesce(v_last.attempt, 0) + 1;
  v_key := 'unlock-' || p_uid::text || '-' || p_item || '-' || v_n;
  insert into public.coin_unlocks (idem_key, uid, item_id, attempt, price) values (v_key, p_uid, p_item, v_n, v_item.price_coins);
  return jsonb_build_object('action', 'new', 'idem_key', v_key, 'price', v_item.price_coins, 'name', v_item.name);
end;
$$;

-- 记录一人付的扣减结果；SUCCEEDED 时发放称号。只认已存在的编号，状态只往前走（SUCCEEDED / FAILED 是终态）
create or replace function public.shop_unlock_settle(p_key text, p_status text, p_reason text)
returns text language plpgsql security definer set search_path = pg_catalog as $$
declare
  v public.coin_unlocks%rowtype;
begin
  if p_status not in ('SUCCEEDED', 'FAILED', 'PROCESSING', 'UNKNOWN') then raise exception 'bad status'; end if;
  select * into v from public.coin_unlocks where idem_key = p_key for update;
  if not found then return 'missing'; end if;
  if v.status in ('SUCCEEDED', 'FAILED') then return v.status; end if;
  update public.coin_unlocks set status = p_status, reason_code = left(p_reason, 64), updated_at = now() where idem_key = p_key;
  if p_status = 'SUCCEEDED' then
    insert into public.inventory (uid, item_id, out_trade_no) values (v.uid, v.item_id, null) on conflict do nothing;
  end if;
  return p_status;
end;
$$;

-- 充值入口限流 + 记录
create or replace function public.shop_buy_begin(p_uid uuid, p_key text, p_sku text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if p_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  perform duanlian_private.check_limit(p_uid, 'shop_buy', 6);
  insert into public.coin_purchases (idem_key, uid, sku_id) values (p_key, p_uid, nullif(p_sku, ''));
end;
$$;
create or replace function public.shop_buy_status(p_key text, p_status text)
returns void language sql security definer set search_path = pg_catalog as $$
  update public.coin_purchases set status = left(p_status, 16) where idem_key = p_key;
$$;
create or replace function public.shop_coins_gate(p_uid uuid)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.check_limit(p_uid, 'shop_coins', 20);
end;
$$;

revoke all on function public.shop_unlock_begin(uuid, text), public.shop_unlock_settle(text, text, text),
  public.shop_buy_begin(uuid, text, text), public.shop_buy_status(text, text), public.shop_coins_gate(uuid) from public, anon, authenticated;
grant execute on function public.shop_unlock_begin(uuid, text), public.shop_unlock_settle(text, text, text),
  public.shop_buy_begin(uuid, text, text), public.shop_buy_status(text, text), public.shop_coins_gate(uuid) to service_role;

notify pgrst, 'reload schema';

commit;
-- 《断链》管理后台（GM 后台，v1）：admin/index.html 用管理员的游戏账号登录，所有操作走下面这些 gm_* 函数。
-- 权限：只有 duanlian_private.gm_admins 里的账号能调用；每个函数开头都先 gm_require(auth.uid())。
-- 所有写操作都记到 duanlian_private.gm_log（谁、对谁、做了什么、原因）。
-- 封号 / 踢下线直接改 auth.users.banned_until、删 auth.sessions（Supabase 的 postgres 角色有权限），不需要 service_role 密钥。
-- 与 Codex 的 admin_* / dl_admin_* 对象互不依赖。

begin;

-- 仓库补齐：生产库已有的「组合包」商品类型（v3.7 七人立绘）
alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check check (kind in ('title', 'bundle'));
insert into public.shop_items (id, kind, name, descr, price_cny, sort, active)
values ('SHOP_PORTRAITS', 'bundle', '全角色立绘组合包', '七名角色的原创新版立绘', 18, 50, true)
on conflict (id) do nothing;

create table if not exists duanlian_private.gm_admins (
  uid uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('owner', 'admin')),
  added_at timestamptz not null default now(),
  added_by uuid
);
create table if not exists duanlian_private.gm_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_name text,
  action text not null,
  target uuid,
  target_name text,
  reason text,
  detail jsonb not null default '{}'
);
create index if not exists gm_log_target on duanlian_private.gm_log (target, at desc);
revoke all on duanlian_private.gm_admins, duanlian_private.gm_log from public, anon, authenticated;

-- 公告：游戏标题页显示；玩家只读当前生效的
create table if not exists public.announcements (
  id bigserial primary key,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  level text not null default 'info' check (level in ('info', 'warn')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid
);
alter table public.announcements enable row level security;
drop policy if exists announcements_read_live on public.announcements;
create policy announcements_read_live on public.announcements for select to anon, authenticated
  using (active and starts_at <= now() and (ends_at is null or ends_at > now()));
revoke all on public.announcements from public, anon, authenticated;
grant select on public.announcements to anon, authenticated;

-- 首个站长：已经在旧后台名单里的账号（生产库里是作者本人）。以后在后台「管理员」页增删
do $$
begin
  if to_regclass('duanlian_private.admin_members') is not null
     and not exists (select 1 from duanlian_private.gm_admins) then
    execute 'insert into duanlian_private.gm_admins (uid, role) select uid, ''owner'' from duanlian_private.admin_members on conflict do nothing';
  end if;
end $$;

-- ---------- 内部工具 ----------
create or replace function duanlian_private.gm_require(p_uid uuid, p_owner boolean default false)
returns text language plpgsql stable set search_path = pg_catalog as $$
declare v_name text; v_role text;
begin
  select g.role, coalesce(p.username, '?') into v_role, v_name
  from duanlian_private.gm_admins g left join public.profiles p on p.id = g.uid where g.uid = p_uid;
  if v_role is null or (p_owner and v_role <> 'owner') then raise exception 'not_admin' using errcode = '42501'; end if;
  return v_name;
end;
$$;
create or replace function duanlian_private.gm_reason(p text)
returns text language plpgsql immutable set search_path = pg_catalog as $$
begin
  if p is null or char_length(btrim(p)) not between 1 and 200 then raise exception 'reason_required' using errcode = '22023'; end if;
  return btrim(p);
end;
$$;
create or replace function duanlian_private.gm_write(p_action text, p_target uuid, p_reason text, p_detail jsonb)
returns void language plpgsql set search_path = pg_catalog as $$
declare v_actor uuid := auth.uid();
begin
  insert into duanlian_private.gm_log (actor, actor_name, action, target, target_name, reason, detail)
  values (v_actor, (select username from public.profiles where id = v_actor), p_action, p_target,
          (select username from public.profiles where id = p_target), p_reason, coalesce(p_detail, '{}'));
end;
$$;
-- 改别人的号之前：账号存在，且不是管理员（管理员之间不能互相封号 / 改资料，站长除外）
create or replace function duanlian_private.gm_target(p_target uuid)
returns void language plpgsql stable set search_path = pg_catalog as $$
begin
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'player_not_found'; end if;
  if exists (select 1 from duanlian_private.gm_admins where uid = p_target)
     and not exists (select 1 from duanlian_private.gm_admins where uid = auth.uid() and role = 'owner') then
    raise exception 'protected_admin' using errcode = '42501';
  end if;
end;
$$;

-- ---------- 读 ----------
create or replace function public.gm_me()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v_name text := duanlian_private.gm_require(auth.uid());
begin
  return jsonb_build_object('uid', auth.uid(), 'username', v_name,
    'role', (select role from duanlian_private.gm_admins where uid = auth.uid()));
end;
$$;

create or replace function public.gm_overview()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'players', (select count(*) from public.profiles),
    'new_1d', (select count(*) from public.profiles where created_at > now() - interval '1 day'),
    'new_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_1d', (select count(*) from auth.users where last_sign_in_at > now() - interval '1 day'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'banned', (select count(*) from auth.users where banned_until > now()),
    'matches_1d', (select count(*) from public.matches where created_at > now() - interval '1 day'),
    'online_1d', (select count(*) from duanlian_private.games where opened_at > now() - interval '1 day'),
    'rooms_live', (select count(*) from duanlian_private.rooms where host_until > now()),
    'queue_live', (select count(*) from duanlian_private.mm_queue where seen_at > now() - interval '30 seconds'),
    'items_owned', (select count(*) from public.inventory),
    'announcements', (select count(*) from public.announcements where active and starts_at <= now() and (ends_at is null or ends_at > now())),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') from (
      select date_trunc('day', created_at)::date d, count(*) n from public.profiles
      where created_at > now() - interval '14 days' group by 1) s),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') from (
      select date_trunc('day', created_at)::date d, count(*) n from public.matches
      where created_at > now() - interval '14 days' group by 1) s),
    'recent', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
      select at, actor_name, action, target_name, reason from duanlian_private.gm_log order by at desc limit 8) x)
  );
end;
$$;

create or replace function public.gm_players(p_query text default '', p_sort text default 'new', p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v_q text := lower(btrim(coalesce(p_query, '')));
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'total', (select count(*) from public.profiles p where v_q = '' or p.username like '%' || v_q || '%'
              or lower(p.nickname) like '%' || v_q || '%' or p.id::text = v_q),
    'rows', (select coalesce(jsonb_agg(r), '[]') from (
      select p.id, p.username, p.nickname, p.avatar, p.title, p.rating, p.created_at,
        u.last_sign_in_at, u.banned_until > now() as banned, u.banned_until,
        coalesce((p.stats ->> 'games')::int, 0) as games, coalesce((p.stats ->> 'onG')::int, 0) as online_games,
        exists (select 1 from duanlian_private.gm_admins g where g.uid = p.id) as admin,
        (select count(*) from public.inventory i where i.uid = p.id) as items
      from public.profiles p left join auth.users u on u.id = p.id
      where v_q = '' or p.username like '%' || v_q || '%' or lower(p.nickname) like '%' || v_q || '%' or p.id::text = v_q
      order by case when p_sort = 'rating' then p.rating end desc nulls last,
               case when p_sort = 'active' then u.last_sign_in_at end desc nulls last,
               case when p_sort = 'games' then coalesce((p.stats ->> 'games')::int, 0) end desc nulls last,
               p.created_at desc
      offset greatest(coalesce(p_offset, 0), 0) limit 50) r));
end;
$$;

create or replace function public.gm_player(p_target uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  select to_jsonb(p) || jsonb_build_object(
      'last_sign_in_at', u.last_sign_in_at, 'banned_until', u.banned_until, 'banned', u.banned_until > now(),
      'real_email', case when u.email like '%@players.duanlian.game' then null else u.email end,
      'sessions', (select count(*) from auth.sessions s where s.user_id = p.id),
      'admin', (select role from duanlian_private.gm_admins g where g.uid = p.id))
    into v from public.profiles p left join auth.users u on u.id = p.id where p.id = p_target;
  if v is null then raise exception 'player_not_found'; end if;
  return v || jsonb_build_object(
    'inventory', (select coalesce(jsonb_agg(jsonb_build_object('id', i.item_id, 'name', s.name, 'kind', s.kind, 'at', i.granted_at,
        'source', case when i.out_trade_no is not null then 'afdian'
                       when exists (select 1 from public.coin_unlocks c where c.uid = i.uid and c.item_id = i.item_id and c.status = 'SUCCEEDED') then 'coins'
                       else 'gm' end) order by s.sort), '[]')
      from public.inventory i join public.shop_items s on s.id = i.item_id where i.uid = p_target),
    'matches', (select coalesce(jsonb_agg(m order by m.created_at desc), '[]') from (
      select id, mode, my_char, opp_char, opp_name, result, rounds, max_hits, created_at, verified
      from public.matches where user_id = p_target order by created_at desc limit 30) m),
    'friends', (select count(*) from public.friendships f where f.status = 'accepted' and p_target in (f.requester, f.addressee)),
    'log', (select coalesce(jsonb_agg(l order by l.at desc), '[]') from (
      select at, actor_name, action, reason, detail from duanlian_private.gm_log where target = p_target order by at desc limit 30) l));
end;
$$;

create or replace function public.gm_catalog()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'name', s.name, 'descr', s.descr,
      'price_coins', s.price_coins, 'sort', s.sort, 'active', s.active,
      'owners', (select count(*) from public.inventory i where i.item_id = s.id)) order by s.sort, s.id), '[]')
    from public.shop_items s);
end;
$$;

create or replace function public.gm_matches(p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'games', (select coalesce(jsonb_agg(g order by g.opened_at desc), '[]') from (
      select g.id, g.opened_at, g.status, g.setup -> 'spar' as spar,
        (select username from public.profiles where id = g.host) host, (select username from public.profiles where id = g.guest) guest,
        (select max(winner_slot) from duanlian_private.reports r where r.game_id = g.id) winner_slot
      from duanlian_private.games g order by g.opened_at desc offset greatest(coalesce(p_offset, 0), 0) limit 50) g),
    'rooms', (select coalesce(jsonb_agg(r order by r.host_until desc), '[]') from (
      select r.id, r.code, r.spar, r.matched, r.host_until,
        (select username from public.profiles where id = r.host) host, (select username from public.profiles where id = r.guest) guest
      from duanlian_private.rooms r where r.host_until > now() order by r.host_until desc limit 50) r));
end;
$$;

create or replace function public.gm_log(p_target uuid default null, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(l order by l.id desc), '[]') from (
    select id, at, actor_name, action, target, target_name, reason, detail from duanlian_private.gm_log
    where p_target is null or target = p_target order by id desc offset greatest(coalesce(p_offset, 0), 0) limit 100) l);
end;
$$;

-- ---------- 玩家操作 ----------
create or replace function public.gm_player_edit(p_target uuid, p_nickname text, p_avatar text, p_title text, p_rating integer, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_old jsonb; v_reason text := duanlian_private.gm_reason(p_reason);
begin
  perform duanlian_private.gm_require(auth.uid()); perform duanlian_private.gm_target(p_target);
  if p_rating is not null and p_rating not between 0 and 5000 then raise exception 'bad_rating' using errcode = '22023'; end if;
  select jsonb_build_object('nickname', nickname, 'avatar', avatar, 'title', title, 'rating', rating) into v_old
    from public.profiles where id = p_target for update;
  update public.profiles set nickname = coalesce(nullif(btrim(p_nickname), ''), nickname), avatar = coalesce(p_avatar, avatar),
    title = case when p_title = '' then null else coalesce(p_title, title) end, rating = coalesce(p_rating, rating)
  where id = p_target;
  perform duanlian_private.gm_write('edit_profile', p_target, v_reason, jsonb_build_object('before', v_old,
    'after', (select jsonb_build_object('nickname', nickname, 'avatar', avatar, 'title', title, 'rating', rating) from public.profiles where id = p_target)));
end;
$$;

-- 给予 / 回收物品。p_targets：玩家 UUID 列表（批量发放）
create or replace function public.gm_item(p_targets uuid[], p_item text, p_op text, p_reason text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); t uuid; n integer := 0; skipped integer := 0;
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_op not in ('grant', 'revoke') then raise exception 'bad_op' using errcode = '22023'; end if;
  if not exists (select 1 from public.shop_items where id = p_item) then raise exception 'item_not_found'; end if;
  if coalesce(array_length(p_targets, 1), 0) not between 1 and 500 then raise exception 'bad_targets' using errcode = '22023'; end if;
  foreach t in array p_targets loop
    if not exists (select 1 from public.profiles where id = t) then skipped := skipped + 1; continue; end if;
    if p_op = 'grant' then
      insert into public.inventory (uid, item_id) values (t, p_item) on conflict do nothing;
    else
      delete from public.inventory where uid = t and item_id = p_item;
      if found then update public.profiles set title = null where id = t and title = p_item; end if;
    end if;
    if found then n := n + 1; perform duanlian_private.gm_write(p_op || '_item', t, v_reason, jsonb_build_object('item', p_item));
    else skipped := skipped + 1; end if;
  end loop;
  return jsonb_build_object('changed', n, 'skipped', skipped);
end;
$$;

-- 成就：给予 / 回收（achievements 是 {ACH_xxx: true}）
create or replace function public.gm_achievement(p_target uuid, p_ach text, p_op text, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason);
begin
  perform duanlian_private.gm_require(auth.uid()); perform duanlian_private.gm_target(p_target);
  if p_ach !~ '^ACH_(FIRST|WIN1|WIN10|WIN50|G100|HIT10|HIT25|LV3|LV4|FIN10|BRK10|PARRY20|BURN|AIR|SIDE|THROW|PERFECT|ALL|CPU2|ON1|ON10)$' then
    raise exception 'bad_achievement' using errcode = '22023'; end if;
  if p_op = 'grant' then
    update public.profiles set achievements = coalesce(achievements, '{}') || jsonb_build_object(p_ach, true) where id = p_target;
  elsif p_op = 'revoke' then
    update public.profiles set achievements = coalesce(achievements, '{}') - p_ach,
      title = case when title = p_ach then null else title end where id = p_target;
  else raise exception 'bad_op' using errcode = '22023'; end if;
  perform duanlian_private.gm_write(p_op || '_achievement', p_target, v_reason, jsonb_build_object('achievement', p_ach));
end;
$$;

-- 清空战绩：删对局记录、统计归零、段位回 1000（不动成就和物品）
create or replace function public.gm_reset_record(p_target uuid, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_n integer;
begin
  perform duanlian_private.gm_require(auth.uid()); perform duanlian_private.gm_target(p_target);
  delete from public.matches where user_id = p_target; get diagnostics v_n = row_count;
  update public.profiles set stats = '{}', rating = 1000 where id = p_target;
  perform duanlian_private.gm_write('reset_record', p_target, v_reason, jsonb_build_object('matches_deleted', v_n));
end;
$$;

-- 封号：p_hours > 0 封这么多小时，-1 永久，0 解封。封号同时踢下线
create or replace function public.gm_ban(p_target uuid, p_hours integer, p_reason text)
returns timestamptz language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_until timestamptz;
begin
  perform duanlian_private.gm_require(auth.uid()); perform duanlian_private.gm_target(p_target);
  if p_target = auth.uid() then raise exception 'cannot_ban_self' using errcode = '42501'; end if;
  if p_hours is null or (p_hours < -1) or p_hours > 87600 then raise exception 'bad_hours' using errcode = '22023'; end if;
  v_until := case when p_hours = 0 then null when p_hours = -1 then 'infinity'::timestamptz else now() + make_interval(hours => p_hours) end;
  update auth.users set banned_until = v_until where id = p_target;
  if v_until is not null then
    delete from auth.sessions where user_id = p_target;
    delete from duanlian_private.mm_queue where uid = p_target;
  end if;
  perform duanlian_private.gm_write(case when v_until is null then 'unban' else 'ban' end, p_target, v_reason,
    jsonb_build_object('hours', p_hours, 'until', v_until));
  return v_until;
end;
$$;

-- 踢下线：作废这个号所有登录会话（已发出的访问令牌最多再用约 1 小时）
create or replace function public.gm_kick(p_target uuid, p_reason text)
returns integer language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_n integer;
begin
  perform duanlian_private.gm_require(auth.uid()); perform duanlian_private.gm_target(p_target);
  delete from auth.sessions where user_id = p_target; get diagnostics v_n = row_count;
  delete from duanlian_private.mm_queue where uid = p_target;
  perform duanlian_private.gm_write('kick', p_target, v_reason, jsonb_build_object('sessions', v_n));
  return v_n;
end;
$$;

-- ---------- 商品 ----------
create or replace function public.gm_item_save(p_id text, p_kind text, p_name text, p_descr text, p_price_coins integer, p_sort integer, p_active boolean, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_old jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  select to_jsonb(s) into v_old from public.shop_items s where id = p_id;
  insert into public.shop_items (id, kind, name, descr, price_cny, price_coins, sort, active)
  values (p_id, coalesce(p_kind, 'title'), btrim(p_name), coalesce(btrim(p_descr), ''), 1, p_price_coins, coalesce(p_sort, 100), coalesce(p_active, true))
  on conflict (id) do update set kind = excluded.kind, name = excluded.name, descr = excluded.descr,
    price_coins = excluded.price_coins, sort = excluded.sort, active = excluded.active;
  perform duanlian_private.gm_write(case when v_old is null then 'create_item' else 'edit_item' end, null, v_reason,
    jsonb_build_object('item', p_id, 'before', v_old));
end;
$$;

-- ---------- 公告 ----------
create or replace function public.gm_announcements()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(a order by a.id desc), '[]') from (select * from public.announcements order by id desc limit 50) a);
end;
$$;
create or replace function public.gm_announce(p_id bigint, p_body text, p_level text, p_hours integer, p_active boolean)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare v_id bigint;
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_id is null then
    insert into public.announcements (body, level, ends_at, created_by)
    values (btrim(p_body), coalesce(p_level, 'info'), case when coalesce(p_hours, 0) > 0 then now() + make_interval(hours => p_hours) end, auth.uid())
    returning id into v_id;
  else
    update public.announcements set active = coalesce(p_active, active) where id = p_id returning id into v_id;
    if v_id is null then raise exception 'not_found'; end if;
  end if;
  perform duanlian_private.gm_write(case when p_id is null then 'announce' else 'announce_toggle' end, null, left(btrim(coalesce(p_body, '')), 200),
    jsonb_build_object('id', v_id, 'active', p_active));
  return v_id;
end;
$$;

-- ---------- 管理员（只有站长 owner 能改） ----------
create or replace function public.gm_admins()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return (select coalesce(jsonb_agg(jsonb_build_object('uid', g.uid, 'username', p.username, 'nickname', p.nickname, 'role', g.role, 'added_at', g.added_at)
    order by g.role desc, g.added_at), '[]') from duanlian_private.gm_admins g left join public.profiles p on p.id = g.uid);
end;
$$;
create or replace function public.gm_admin_set(p_username text, p_role text, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_uid uuid;
begin
  perform duanlian_private.gm_require(auth.uid(), true);
  select id into v_uid from public.profiles where username = lower(btrim(p_username));
  if v_uid is null then raise exception 'player_not_found'; end if;
  if v_uid = auth.uid() then raise exception 'cannot_change_self' using errcode = '42501'; end if;
  if p_role is null or p_role = '' then delete from duanlian_private.gm_admins where uid = v_uid;
  elsif p_role in ('owner', 'admin') then
    insert into duanlian_private.gm_admins (uid, role, added_by) values (v_uid, p_role, auth.uid())
    on conflict (uid) do update set role = excluded.role;
  else raise exception 'bad_role' using errcode = '22023'; end if;
  perform duanlian_private.gm_write('admin_set', v_uid, v_reason, jsonb_build_object('role', nullif(p_role, '')));
end;
$$;

-- ---------- 权限 ----------
revoke all on function duanlian_private.gm_require(uuid, boolean), duanlian_private.gm_reason(text),
  duanlian_private.gm_write(text, uuid, text, jsonb), duanlian_private.gm_target(uuid) from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['gm_me()', 'gm_overview()', 'gm_players(text, text, integer)', 'gm_player(uuid)', 'gm_catalog()',
    'gm_matches(integer)', 'gm_log(uuid, integer)', 'gm_player_edit(uuid, text, text, text, integer, text)',
    'gm_item(uuid[], text, text, text)', 'gm_achievement(uuid, text, text, text)', 'gm_reset_record(uuid, text)',
    'gm_ban(uuid, integer, text)', 'gm_kick(uuid, text)', 'gm_item_save(text, text, text, text, integer, integer, boolean, text)',
    'gm_announcements()', 'gm_announce(bigint, text, text, integer, boolean)', 'gm_admins()', 'gm_admin_set(text, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;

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

-- 保留 GM 后续调整和玩家已有库存。组合包不设置支付方案或断链币价格。
insert into public.shop_items (id, kind, name, descr, price_cny, price_coins, sort, active)
values ('SHOP_PORTRAIT_EDITION', 'bundle', '十一人立绘演武包', '十一人全身立绘、动作间帧与专属奥义。可在商城试招。', 1, null, 51, true)
on conflict (id) do nothing;

-- v4.5 邮箱：好友之间互寄信件、官方（GM）给玩家发信。
-- 客户端只能读、删自己收到的信；寄信、标已读、官方发信都走下面的函数（会检查好友关系、限流、长度和管理员身份）。
-- 剧情来信和链印是本机数据，不经过这张表。

create table if not exists public.mail (
  id bigint generated always as identity primary key,
  recipient uuid not null references auth.users (id) on delete cascade,
  sender uuid references auth.users (id) on delete set null,
  sender_nick text not null default '',
  kind text not null default 'friend' check (kind in ('friend', 'system')),
  subject text not null check (char_length(btrim(subject)) between 1 and 30),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists mail_recipient_time on public.mail (recipient, created_at desc);
create index if not exists mail_sender_time on public.mail (sender, created_at desc);
alter table public.mail enable row level security;
drop policy if exists mail_select_own on public.mail;
create policy mail_select_own on public.mail for select to authenticated using (auth.uid() = recipient);
drop policy if exists mail_delete_own on public.mail;
create policy mail_delete_own on public.mail for delete to authenticated using (auth.uid() = recipient);
revoke all on public.mail from public, anon, authenticated;
grant select, delete on public.mail to authenticated;

-- 给好友寄信：每分钟最多 6 封、每天最多 50 封；对方信箱最多存 200 封
create or replace function public.mail_send(p_to uuid, p_subject text, p_body text)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare v_me uuid := auth.uid(); v_nick text; v_id bigint;
begin
  if v_me is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_to is null or p_to = v_me then raise exception 'bad recipient'; end if;
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 30 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 300 then
    raise exception 'bad length';
  end if;
  perform duanlian_private.check_limit(v_me, 'mail_send', 6);
  if not exists (select 1 from public.friendships f where f.status = 'accepted'
      and ((f.requester = v_me and f.addressee = p_to) or (f.requester = p_to and f.addressee = v_me))) then
    raise exception 'not friends' using errcode = '42501';
  end if;
  if (select count(*) from public.mail m where m.sender = v_me and m.created_at > now() - interval '1 day') >= 50 then
    raise exception 'daily mail limit';
  end if;
  if (select count(*) from public.mail m where m.recipient = p_to) >= 200 then raise exception 'mailbox full'; end if;
  select p.nickname into v_nick from public.profiles p where p.id = v_me;
  insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
  values (p_to, v_me, coalesce(v_nick, ''), 'friend', btrim(p_subject), btrim(p_body))
  returning id into v_id;
  return v_id;
end;
$$;

-- 标已读（只能标自己收到的）
create or replace function public.mail_read(p_id bigint)
returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update public.mail set read_at = coalesce(read_at, now()) where id = p_id and recipient = auth.uid();
end;
$$;

-- 官方发信：p_targets 为空就发给所有玩家；记进管理日志
create or replace function public.gm_mail(p_targets uuid[], p_subject text, p_body text)
returns integer language plpgsql security definer set search_path = pg_catalog as $$
declare v_n integer;
begin
  perform duanlian_private.gm_require(auth.uid());
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 30 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 300 then
    raise exception 'bad length';
  end if;
  insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
  select p.id, auth.uid(), '断链官方', 'system', btrim(p_subject), btrim(p_body)
  from public.profiles p where p_targets is null or p.id = any(p_targets);
  get diagnostics v_n = row_count;
  perform duanlian_private.gm_write('mail', case when cardinality(p_targets) = 1 then p_targets[1] end, left(btrim(p_subject), 200),
    jsonb_build_object('count', v_n, 'all', p_targets is null));
  return v_n;
end;
$$;

revoke all on function public.mail_send(uuid, text, text), public.mail_read(bigint), public.gm_mail(uuid[], text, text) from public, anon;
grant execute on function public.mail_send(uuid, text, text), public.mail_read(bigint), public.gm_mail(uuid[], text, text) to authenticated;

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

-- v4.8 新英雄「衍」（CH_YAN）：联机开局（online_open）和人机战绩（record_cpu_match）的角色名单加上 CH_YAN。
-- 和 20261129000000_game_config.sql 一样，只替换两处完全匹配的名单，保留库里额外的校验、限流和权限；名单对不上就报错停下，不改任何东西。
-- 联机协议 26（库从 20261124000000_protocol_range.sql 起接受 14–30，不用改）。可以重复运行。

begin;

do $$
declare
  v_sig regprocedure;
  v_def text;
  v_old constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI)$';
  v_new constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI|YAN)$';
begin
  foreach v_sig in array array[
    'public.online_open(uuid,text,uuid,jsonb)'::regprocedure,
    'public.record_cpu_match(text,text,text,text,integer,integer,text,text)'::regprocedure
  ] loop
    v_def := pg_get_functiondef(v_sig);
    if cardinality(string_to_array(v_def, v_old)) = 3 and strpos(v_def, v_new) = 0 then
      execute replace(v_def, v_old, v_new);
    elsif cardinality(string_to_array(v_def, v_new)) <> 3 or strpos(v_def, v_old) > 0 then
      raise exception 'Review the character allowlist in % before adding CH_YAN', v_sig;
    end if;
  end loop;
end;
$$;

notify pgrst, 'reload schema';

commit;

-- 订单提醒：玩家点「我已付款」后，推送到作者手机（企业微信 / 钉钉 / 飞书群机器人、Server酱、PushPlus、Bark，或任意接收 JSON 的 https 网址）。
-- 推送地址里带密钥：只存在 duanlian_private（玩家和 API 都读不到），后台只显示打码后的样子。地址由站长在后台「订单」页自己填，不进仓库。
-- 推送走 pg_net：异步，事务提交后才发出；推送出错只记警告，不影响玩家「我已付款」。每小时最多推 30 条，超出的只计数（后台还能看到订单）。
-- 后台轮询 gm_pay_pending() 给「订单」页签加角标、响铃。
-- 依赖 20261203000000_qrpay.sql、20261128000000_gm_console.sql。

begin;

create extension if not exists pg_net with schema extensions;

-- 设置：只有一行
create table if not exists duanlian_private.pay_notify (
  id smallint primary key default 1 check (id = 1),
  url text check (url is null or (char_length(url) <= 400 and url ~ '^https://')),
  enabled boolean not null default false,
  updated_at timestamptz,
  updated_by uuid,
  win_start timestamptz not null default now(),   -- 每小时上限的计数窗口
  win_count integer not null default 0,
  skipped integer not null default 0              -- 这个小时超出上限没推的条数
);
insert into duanlian_private.pay_notify (id) values (1) on conflict (id) do nothing;
revoke all on duanlian_private.pay_notify from public, anon, authenticated;

-- 推送记录（pg_net 的请求号），后台据此查结果；只留 7 天
create table if not exists duanlian_private.pay_notify_log (
  req bigint primary key,
  kind text not null check (kind in ('order', 'test')),
  order_code text,
  at timestamptz not null default now()
);
create index if not exists pay_notify_log_at on duanlian_private.pay_notify_log (at desc);
revoke all on duanlian_private.pay_notify_log from public, anon, authenticated;

-- 地址打码：只留域名和最后 4 位
create or replace function duanlian_private.pay_notify_mask(p text)
returns text language sql immutable set search_path = pg_catalog as $$
  select case when p is null then null
    else coalesce(substring(p from '^https://[^/?#]+'), 'https://?') || '/…' || right(p, 4) end;
$$;

-- 按网址认推送服务（决定发什么格式）
create or replace function duanlian_private.pay_notify_kind(p text)
returns text language sql immutable set search_path = pg_catalog as $$
  select case
    when p is null then null
    when p ~* '^https://qyapi\.weixin\.qq\.com/' then 'wecom'
    when p ~* '^https://oapi\.dingtalk\.com/' then 'dingtalk'
    when p ~* '^https://open\.(feishu\.cn|larksuite\.com)/' then 'feishu'
    when p ~* '^https://(sctapi\.ftqq\.com|[a-z0-9-]+\.push\.ft07\.com)/' then 'serverchan'
    when p ~* '^https://(www\.)?pushplus\.plus/' then 'pushplus'
    when p ~* '^https://api\.day\.app/' then 'bark'
    else 'webhook' end;
$$;

-- 玩家自己填的文字（昵称、付款人昵称）放进推送前去掉换行和会被当成链接 / 格式的符号
create or replace function duanlian_private.pay_notify_plain(p text)
returns text language sql immutable set search_path = pg_catalog as $$
  select left(btrim(regexp_replace(translate(coalesce(p, ''), '[]()<>`*_#|\~', repeat(' ', 13)), '\s+', ' ', 'g')), 40);
$$;

-- 发一条：返回 pg_net 请求号；没设地址、没开（测试除外）或超出每小时上限时返回 null
create or replace function duanlian_private.pay_notify_send(p_title text, p_text text, p_kind text, p_order text, p_data jsonb)
returns bigint language plpgsql security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_notify; v_kind text; v_url text; v_body jsonb; v_id bigint; v_msg text := p_title || E'\n' || p_text;
begin
  select * into c from duanlian_private.pay_notify where id = 1 for update;
  if c.url is null or (p_kind = 'order' and not c.enabled) then return null; end if;
  if c.win_start < now() - interval '1 hour' then
    update duanlian_private.pay_notify set win_start = now(), win_count = 0, skipped = 0 where id = 1;
    c.win_count := 0;
  end if;
  if c.win_count >= 30 then
    update duanlian_private.pay_notify set skipped = skipped + 1 where id = 1;
    return null;
  end if;
  v_kind := duanlian_private.pay_notify_kind(c.url); v_url := c.url;
  v_body := case v_kind
    when 'wecom' then jsonb_build_object('msgtype', 'text', 'text', jsonb_build_object('content', v_msg))
    when 'dingtalk' then jsonb_build_object('msgtype', 'text', 'text', jsonb_build_object('content', v_msg))   -- 机器人安全设置选「自定义关键词：断链」
    when 'feishu' then jsonb_build_object('msg_type', 'text', 'content', jsonb_build_object('text', v_msg))
    when 'serverchan' then jsonb_build_object('title', left(p_title, 32), 'desp', replace(p_text, E'\n', E'\n\n'))
    when 'pushplus' then jsonb_build_object('token', substring(c.url from '[?&]token=([^&#]+)'), 'title', p_title, 'content', p_text, 'template', 'txt')
    when 'bark' then jsonb_build_object('title', p_title, 'body', p_text, 'group', '断链')
    else jsonb_build_object('title', p_title, 'text', p_text, 'source', 'duanlian', 'kind', p_kind, 'data', coalesce(p_data, '{}'::jsonb)) end;
  if v_kind = 'pushplus' then v_url := 'https://www.pushplus.plus/send'; end if;   -- token 放进 JSON
  v_id := net.http_post(url := v_url, body := v_body, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 8000);
  update duanlian_private.pay_notify set win_count = win_count + 1 where id = 1;
  delete from duanlian_private.pay_notify_log where at < now() - interval '7 days';
  insert into duanlian_private.pay_notify_log (req, kind, order_code) values (v_id, p_kind, p_order) on conflict (req) do nothing;
  return v_id;
end;
$$;

-- 一条推送的结果：还在排队 / 已返回（HTTP 状态和回复前 300 字）/ 太久查不到了
create or replace function duanlian_private.pay_notify_result(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare r record;
begin
  if p_id is null then return null; end if;
  select status_code, left(content, 300) as body, timed_out, left(error_msg, 200) as error, created into r from net._http_response where id = p_id;
  if found then
    return jsonb_build_object('id', p_id, 'state', 'done', 'status', r.status_code, 'body', r.body, 'timed_out', coalesce(r.timed_out, false), 'error', r.error, 'at', r.created);
  end if;
  if exists (select 1 from net.http_request_queue where id = p_id) then return jsonb_build_object('id', p_id, 'state', 'pending'); end if;
  return jsonb_build_object('id', p_id, 'state', 'gone');
end;
$$;
revoke all on function duanlian_private.pay_notify_mask(text), duanlian_private.pay_notify_kind(text), duanlian_private.pay_notify_plain(text),
  duanlian_private.pay_notify_send(text, text, text, text, jsonb), duanlian_private.pay_notify_result(bigint) from public, anon, authenticated;

-- 玩家第一次点「我已付款」时推送（再点一次只更新时间，不重复推）
create or replace function duanlian_private.pay_notify_claim()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare v_item text; v_nick text; v_user text; v_ch text; v_n integer; v_amt text;
begin
  begin
    select name into v_item from public.shop_items where id = new.item_id;
    select nickname, username into v_nick, v_user from public.profiles where id = new.uid;
    select count(*) into v_n from public.pay_orders where status = 'open' and claimed_at is not null;
    v_ch := case new.channel when 'wechat' then '微信' else '支付宝' end;
    v_amt := trim_scale(new.amount)::text;
    perform duanlian_private.pay_notify_send(
      format('断链 · 新订单待确认 ¥%s', v_amt),
      format(E'订单号：%s\n商品：%s\n金额：¥%s（%s）\n玩家：%s（%s）\n付款人昵称：%s\n现在共 %s 单等你确认。对照%s账单核对金额和备注里的订单号，再到后台「订单」页确认：https://duanliangame.github.io/admin/#pay',
        new.code, coalesce(v_item, new.item_id), v_amt, v_ch, coalesce(nullif(duanlian_private.pay_notify_plain(v_nick), ''), '—'), coalesce(v_user, '?'),
        coalesce(nullif(duanlian_private.pay_notify_plain(new.payer_note), ''), '（没填）'), v_n, v_ch),
      'order', new.code,
      jsonb_build_object('order', new.code, 'item', new.item_id, 'item_name', v_item, 'amount', new.amount, 'channel', new.channel, 'pending', v_n));
  exception when others then
    raise warning 'pay_notify failed: %', sqlerrm;   -- 推送出错不能让玩家的「我已付款」失败
  end;
  return null;
end;
$$;
revoke all on function duanlian_private.pay_notify_claim() from public, anon, authenticated;
drop trigger if exists pay_orders_notify on public.pay_orders;
create trigger pay_orders_notify after update of claimed_at on public.pay_orders
  for each row when (old.claimed_at is null and new.claimed_at is not null and new.status = 'open')
  execute function duanlian_private.pay_notify_claim();

-- ---------- 管理后台 ----------
-- 待确认订单（玩家点过「我已付款」、还没处理的），后台每 30 秒查一次
create or replace function public.gm_pay_pending()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'claimed', (select count(*) from public.pay_orders where status = 'open' and claimed_at is not null),
    'open', (select count(*) from public.pay_orders where status = 'open'),
    'latest', (select coalesce(jsonb_agg(r), '[]') from (
      select o.id, o.code, o.amount, o.channel, o.claimed_at, s.name as item_name, p.nickname
      from public.pay_orders o left join public.shop_items s on s.id = o.item_id left join public.profiles p on p.id = o.uid
      where o.status = 'open' and o.claimed_at is not null order by o.claimed_at desc limit 5) r));
end;
$$;

-- 推送设置（地址打码）+ 最近几次推送的结果
create or replace function public.gm_notify_get()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare c duanlian_private.pay_notify; v_fresh boolean;
begin
  perform duanlian_private.gm_require(auth.uid());
  select * into c from duanlian_private.pay_notify where id = 1;
  v_fresh := c.win_start >= now() - interval '1 hour';
  return jsonb_build_object('set', c.url is not null, 'url', duanlian_private.pay_notify_mask(c.url), 'kind', duanlian_private.pay_notify_kind(c.url),
    'enabled', coalesce(c.enabled, false), 'updated_at', c.updated_at, 'limit', 30,
    'hour_count', case when v_fresh then c.win_count else 0 end, 'skipped', case when v_fresh then c.skipped else 0 end,
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('kind', l.kind, 'order', l.order_code, 'at', l.at, 'result', duanlian_private.pay_notify_result(l.req)) order by l.at desc), '[]')
      from (select * from duanlian_private.pay_notify_log order by at desc limit 5) l));
end;
$$;

-- 改推送设置（只限站长）：p_url 为 null = 不改地址，'' = 清除；p_enabled 为 null = 不改开关。地址清空后自动关闭
create or replace function public.gm_notify_set(p_url text, p_enabled boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_url text := btrim(coalesce(p_url, '')); v_host text; c duanlian_private.pay_notify;
begin
  perform duanlian_private.gm_require(auth.uid(), true);
  perform duanlian_private.check_limit(auth.uid(), 'gm_notify', 10);
  if p_url is not null and v_url <> '' then
    v_host := lower(substring(v_url from '^https://([^/?#:]+)'));
    if char_length(v_url) > 400 or v_url ~ '\s' or v_host is null or v_host !~ '^[a-z0-9.-]+\.[a-z]{2,}$'
       or v_host ~ '^[0-9.]+$' or v_host ~ '(^|\.)(localhost|local|internal|supabase\.co|supabase\.in)$' then
      raise exception 'bad_url' using errcode = '22023';
    end if;
  end if;
  update duanlian_private.pay_notify set
    url = case when p_url is null then url when v_url = '' then null else v_url end,
    updated_at = now(), updated_by = auth.uid()
  where id = 1;
  update duanlian_private.pay_notify set enabled = url is not null and coalesce(p_enabled, enabled) where id = 1 returning * into c;
  perform duanlian_private.gm_write('notify_set', null,
    case when c.url is null then '清除推送地址' when c.enabled then '开启订单提醒' else '关闭订单提醒' end,
    jsonb_build_object('url', duanlian_private.pay_notify_mask(c.url), 'kind', duanlian_private.pay_notify_kind(c.url), 'enabled', c.enabled, 'url_changed', p_url is not null));
  return public.gm_notify_get();
end;
$$;

-- 发一条测试推送（只限站长；关着也能测），返回请求号，后台再用 gm_notify_result 查结果
create or replace function public.gm_notify_test()
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare v_name text := duanlian_private.gm_require(auth.uid(), true); v_id bigint;
begin
  perform duanlian_private.check_limit(auth.uid(), 'gm_notify', 10);
  if not exists (select 1 from duanlian_private.pay_notify where id = 1 and url is not null) then raise exception 'notify_not_set'; end if;
  v_id := duanlian_private.pay_notify_send('断链 · 订单提醒测试',
    format(E'这是一条测试消息（%s 在管理后台点了「发送测试」）。\n玩家点「我已付款」后，会像这样推送订单号、商品、金额和付款人昵称。', v_name), 'test', null, null);
  if v_id is null then raise exception 'notify_limited'; end if;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.gm_notify_result(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  if not exists (select 1 from duanlian_private.pay_notify_log where req = p_id) then raise exception 'not_found'; end if;   -- 只查自己发的推送
  return duanlian_private.pay_notify_result(p_id);
end;
$$;

revoke all on function public.gm_pay_pending(), public.gm_notify_get(), public.gm_notify_set(text, boolean), public.gm_notify_test(), public.gm_notify_result(bigint) from public, anon;
grant execute on function public.gm_pay_pending(), public.gm_notify_get(), public.gm_notify_set(text, boolean), public.gm_notify_test(), public.gm_notify_result(bigint) to authenticated;

notify pgrst, 'reload schema';

commit;

-- 观星台独立立绘商品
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

-- 后台只管正式玩家（后台改版 v2）：测试账号不进玩家列表、总览统计、对局页和群发信件。不删任何账号和数据。
-- 自动认定：账号名是 qa + 10 位十六进制 + 一个字母（如 qa646f71194da，发布验收脚本建的号，昵称「发布验收1 / 2」，2026-11-22 那批共 15 个）。
-- 手动：后台玩家详情「设为测试账号」、测试账号列表「恢复为正式玩家」，记在 duanlian_private.gm_testers（覆盖自动认定），写操作日志。
-- 只改后台和数据库，游戏不用发版。订单页不过滤（钱的事都要看得到，测试账号的订单会标出来）。可以重复运行。

begin;

create table if not exists duanlian_private.gm_testers (
  uid uuid primary key references auth.users (id) on delete cascade,
  test boolean not null,
  at timestamptz not null default now(),
  by uuid,
  reason text
);
revoke all on duanlian_private.gm_testers from public, anon, authenticated;

create or replace function duanlian_private.gm_is_test(p_uid uuid, p_username text)
returns boolean language sql stable set search_path = pg_catalog as $$
  select coalesce((select t.test from duanlian_private.gm_testers t where t.uid = p_uid),
                  coalesce(p_username, '') ~ '^qa[0-9a-f]{10}[a-z]$');
$$;
create or replace function duanlian_private.gm_is_test(p_uid uuid)
returns boolean language sql stable set search_path = pg_catalog as $$
  select duanlian_private.gm_is_test(p_uid, (select username from public.profiles where id = p_uid));
$$;
revoke all on function duanlian_private.gm_is_test(uuid, text), duanlian_private.gm_is_test(uuid) from public, anon, authenticated;

-- ---------- 总览：只算正式玩家；联机和人机分开 ----------
create or replace function public.gm_overview()
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  with f as (
    select p.id, p.created_at, u.last_sign_in_at, u.banned_until
    from public.profiles p left join auth.users u on u.id = p.id
    where not duanlian_private.gm_is_test(p.id, p.username))
  select jsonb_build_object(
    'players', (select count(*) from f),
    'tests', (select count(*) from public.profiles p where duanlian_private.gm_is_test(p.id, p.username)),
    'new_1d', (select count(*) from f where created_at > now() - interval '1 day'),
    'new_7d', (select count(*) from f where created_at > now() - interval '7 days'),
    'active_1d', (select count(*) from f where last_sign_in_at > now() - interval '1 day'),
    'active_7d', (select count(*) from f where last_sign_in_at > now() - interval '7 days'),
    'banned', (select count(*) from f where banned_until > now()),
    'matches_1d', (select count(*) from public.matches m where m.created_at > now() - interval '1 day' and m.user_id in (select id from f)),
    'cpu_1d', (select count(*) from public.matches m where m.created_at > now() - interval '1 day' and m.mode = 'cpu' and m.user_id in (select id from f)),
    'online_1d', (select count(*) from duanlian_private.games g where g.opened_at > now() - interval '1 day'
                    and g.host in (select id from f) and g.guest in (select id from f)),
    'rooms_live', (select count(*) from duanlian_private.rooms r where r.host_until > now() and r.host in (select id from f)),
    'queue_live', (select count(*) from duanlian_private.mm_queue q where q.seen_at > now() - interval '30 seconds' and q.uid in (select id from f)),
    'items_owned', (select count(*) from public.inventory i where i.uid in (select id from f)),
    'announcements', (select count(*) from public.announcements where active and starts_at <= now() and (ends_at is null or ends_at > now())),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') from (
      select date_trunc('day', created_at)::date d, count(*) n from f
      where created_at > now() - interval '14 days' group by 1) s),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') from (
      select date_trunc('day', m.created_at)::date d, count(*) n from public.matches m
      where m.created_at > now() - interval '14 days' and m.user_id in (select id from f) group by 1) s),
    'recent', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
      select at, actor_name, action, target, target_name, reason from duanlian_private.gm_log order by at desc limit 8) x)
  ) into v;
  return v;
end;
$$;

-- ---------- 玩家列表：p_scope = formal（默认，正式玩家）/ banned（正式玩家里封禁中的）/ admin（管理员）/ test（测试账号） ----------
drop function if exists public.gm_players(text, text, integer);
create or replace function public.gm_players(p_query text default '', p_sort text default 'new', p_offset integer default 0, p_scope text default 'formal')
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v_q text := lower(btrim(coalesce(p_query, ''))); v_scope text := coalesce(nullif(p_scope, ''), 'formal'); v jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  if v_scope not in ('formal', 'banned', 'admin', 'test') then raise exception 'bad_scope' using errcode = '22023'; end if;
  with a as (
    select p.id, p.username, p.nickname, p.avatar, p.title, p.rating, p.created_at, p.stats,
      u.last_sign_in_at, coalesce(u.banned_until > now(), false) as banned, u.banned_until,
      exists (select 1 from duanlian_private.gm_admins g where g.uid = p.id) as admin,
      duanlian_private.gm_is_test(p.id, p.username) as test
    from public.profiles p left join auth.users u on u.id = p.id),
  s as (
    select * from a
    where case v_scope when 'formal' then not a.test when 'banned' then not a.test and a.banned
                       when 'admin' then a.admin else a.test end
      and (v_q = '' or a.username like '%' || v_q || '%' or lower(a.nickname) like '%' || v_q || '%' or a.id::text = v_q))
  select jsonb_build_object(
    'total', (select count(*) from s),
    'counts', jsonb_build_object('formal', (select count(*) from a where not a.test), 'banned', (select count(*) from a where not a.test and a.banned),
                                 'admin', (select count(*) from a where a.admin), 'test', (select count(*) from a where a.test)),
    'rows', (select coalesce(jsonb_agg(r), '[]') from (
      select s.id, s.username, s.nickname, s.avatar, s.title, s.rating, s.created_at, s.last_sign_in_at, s.banned, s.banned_until, s.admin, s.test,
        coalesce((s.stats ->> 'games')::int, 0) as games, coalesce((s.stats ->> 'onG')::int, 0) as online_games,
        (select count(*) from public.inventory i where i.uid = s.id) as items
      from s
      order by case when p_sort = 'rating' then s.rating end desc nulls last,
               case when p_sort = 'active' then s.last_sign_in_at end desc nulls last,
               case when p_sort = 'games' then coalesce((s.stats ->> 'games')::int, 0) end desc nulls last,
               s.created_at desc
      offset greatest(coalesce(p_offset, 0), 0) limit 50) r)) into v;
  return v;
end;
$$;

-- ---------- 玩家详情：多返回 test ----------
create or replace function public.gm_player(p_target uuid)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
declare v jsonb;
begin
  perform duanlian_private.gm_require(auth.uid());
  select to_jsonb(p) || jsonb_build_object(
      'last_sign_in_at', u.last_sign_in_at, 'banned_until', u.banned_until, 'banned', u.banned_until > now(),
      'real_email', case when u.email like '%@players.duanlian.game' then null else u.email end,
      'sessions', (select count(*) from auth.sessions s where s.user_id = p.id),
      'admin', (select role from duanlian_private.gm_admins g where g.uid = p.id),
      'test', duanlian_private.gm_is_test(p.id, p.username))
    into v from public.profiles p left join auth.users u on u.id = p.id where p.id = p_target;
  if v is null then raise exception 'player_not_found'; end if;
  return v || jsonb_build_object(
    'inventory', (select coalesce(jsonb_agg(jsonb_build_object('id', i.item_id, 'name', s.name, 'kind', s.kind, 'at', i.granted_at,
        'source', case when i.out_trade_no is not null then 'afdian'
                       when exists (select 1 from public.coin_unlocks c where c.uid = i.uid and c.item_id = i.item_id and c.status = 'SUCCEEDED') then 'coins'
                       else 'gm' end) order by s.sort), '[]')
      from public.inventory i join public.shop_items s on s.id = i.item_id where i.uid = p_target),
    'matches', (select coalesce(jsonb_agg(m order by m.created_at desc), '[]') from (
      select id, mode, my_char, opp_char, opp_name, result, rounds, max_hits, created_at, verified
      from public.matches where user_id = p_target order by created_at desc limit 30) m),
    'friends', (select count(*) from public.friendships f where f.status = 'accepted' and p_target in (f.requester, f.addressee)),
    'log', (select coalesce(jsonb_agg(l order by l.at desc), '[]') from (
      select at, actor_name, action, reason, detail from duanlian_private.gm_log where target = p_target order by at desc limit 30) l));
end;
$$;

-- ---------- 对局页：只列两边都是正式玩家的对局和房间 ----------
create or replace function public.gm_matches(p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog as $$
begin
  perform duanlian_private.gm_require(auth.uid());
  return jsonb_build_object(
    'games', (select coalesce(jsonb_agg(g order by g.opened_at desc), '[]') from (
      select g.id, g.opened_at, g.status, g.setup -> 'spar' as spar,
        (select username from public.profiles where id = g.host) host, (select username from public.profiles where id = g.guest) guest,
        (select max(winner_slot) from duanlian_private.reports r where r.game_id = g.id) winner_slot
      from duanlian_private.games g
      where not duanlian_private.gm_is_test(g.host) and not duanlian_private.gm_is_test(g.guest)
      order by g.opened_at desc offset greatest(coalesce(p_offset, 0), 0) limit 50) g),
    'rooms', (select coalesce(jsonb_agg(r order by r.host_until desc), '[]') from (
      select r.id, r.code, r.spar, r.matched, r.host_until,
        (select username from public.profiles where id = r.host) host, (select username from public.profiles where id = r.guest) guest
      from duanlian_private.rooms r
      where r.host_until > now() and not duanlian_private.gm_is_test(r.host) and (r.guest is null or not duanlian_private.gm_is_test(r.guest))
      order by r.host_until desc limit 50) r));
end;
$$;

-- ---------- 群发信件：不填账号 = 发给所有正式玩家（不寄给测试账号） ----------
create or replace function public.gm_mail(p_targets uuid[], p_subject text, p_body text)
returns integer language plpgsql security definer set search_path = pg_catalog as $$
declare v_n integer;
begin
  perform duanlian_private.gm_require(auth.uid());
  if char_length(btrim(coalesce(p_subject, ''))) not between 1 and 30 or char_length(btrim(coalesce(p_body, ''))) not between 1 and 300 then
    raise exception 'bad length';
  end if;
  insert into public.mail (recipient, sender, sender_nick, kind, subject, body)
  select p.id, auth.uid(), '断链官方', 'system', btrim(p_subject), btrim(p_body)
  from public.profiles p
  where (p_targets is null and not duanlian_private.gm_is_test(p.id, p.username)) or p.id = any(p_targets);
  get diagnostics v_n = row_count;
  perform duanlian_private.gm_write('mail', case when cardinality(p_targets) = 1 then p_targets[1] end, left(btrim(p_subject), 200),
    jsonb_build_object('count', v_n, 'all', p_targets is null));
  return v_n;
end;
$$;

-- ---------- 标记 / 取消测试账号：管理员不能标（先移出管理员名单） ----------
create or replace function public.gm_set_test(p_target uuid, p_test boolean, p_reason text)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare v_reason text := duanlian_private.gm_reason(p_reason); v_before boolean;
begin
  perform duanlian_private.gm_require(auth.uid());
  if p_test is null then raise exception 'bad_test' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'player_not_found'; end if;
  if p_test and exists (select 1 from duanlian_private.gm_admins where uid = p_target) then raise exception 'admin_not_test' using errcode = '42501'; end if;
  v_before := duanlian_private.gm_is_test(p_target);
  insert into duanlian_private.gm_testers (uid, test, by, reason) values (p_target, p_test, auth.uid(), v_reason)
  on conflict (uid) do update set test = excluded.test, at = now(), by = excluded.by, reason = excluded.reason;
  perform duanlian_private.gm_write('set_test', p_target, v_reason, jsonb_build_object('test', p_test, 'before', v_before));
  return p_test;
end;
$$;

revoke all on function public.gm_players(text, text, integer, text), public.gm_set_test(uuid, boolean, text) from public, anon;
grant execute on function public.gm_players(text, text, integer, text), public.gm_set_test(uuid, boolean, text) to authenticated;

notify pgrst, 'reload schema';
commit;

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
