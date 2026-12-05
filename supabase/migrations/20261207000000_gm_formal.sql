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
