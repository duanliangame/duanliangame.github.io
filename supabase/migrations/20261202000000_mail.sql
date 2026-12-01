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
