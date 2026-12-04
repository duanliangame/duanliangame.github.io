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
