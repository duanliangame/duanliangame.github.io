-- v7.0：联机协议 31（新角色缚 CH_FU、篆 CH_ZHUAN；雷蓄满时间 72 → 60 帧）。
-- 1. 协议范围上限 30 → 60，一次放够（v6.0 已经用到 30）。下限不动：开房 14、排队 13、v20 开局 20。
--    涉及：rooms_protocol_check 约束、make_room、mm_join、mm_poll、room_start_v20。
-- 2. 联机开局（online_open）和人机战绩（record_cpu_match）的角色名单加上 CH_FU、CH_ZHUAN。
-- 和 20261205000000_char_yan.sql 一样：只替换完全匹配的那一段文字，保留库里额外的校验、限流和权限；
-- 对不上就报错停下，整段回滚，不改任何东西。可以重复运行（已经改过的会跳过）。

begin;

alter table duanlian_private.rooms drop constraint if exists rooms_protocol_check;
alter table duanlian_private.rooms add constraint rooms_protocol_check check (protocol between 14 and 60);

do $$
declare
  r record;
  v_def text;
begin
  for r in select * from (values
    ('duanlian_private.make_room(uuid,uuid,uuid,boolean,integer)', 'not between 14 and 30', 'not between 14 and 60'),
    ('public.mm_join(integer)', 'not between 13 and 30', 'not between 13 and 60'),
    ('public.mm_poll(integer)', 'between 14 and 30', 'between 14 and 60'),
    ('public.room_start_v20(uuid,uuid,jsonb)', 'between 20 and 30', 'between 20 and 60')
  ) as t(sig, old_txt, new_txt) loop
    v_def := pg_get_functiondef(r.sig::regprocedure);
    if cardinality(string_to_array(v_def, r.old_txt)) = 2 and strpos(v_def, r.new_txt) = 0 then
      execute replace(v_def, r.old_txt, r.new_txt);
    elsif not (strpos(v_def, r.new_txt) > 0 and strpos(v_def, r.old_txt) = 0) then
      raise exception 'Review the protocol range in % before widening it to 60', r.sig;
    end if;
  end loop;
end;
$$;

do $$
declare
  v_sig regprocedure;
  v_def text;
  v_old constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI|YAN)$';
  v_new constant text := '^CH_(JIN|LAN|YUE|YING|LING|SHUANG|LEI|SUN|PAN|XIAN|KUI|YAN|FU|ZHUAN)$';
begin
  foreach v_sig in array array[
    'public.online_open(uuid,text,uuid,jsonb)'::regprocedure,
    'public.record_cpu_match(text,text,text,text,integer,integer,text,text)'::regprocedure
  ] loop
    v_def := pg_get_functiondef(v_sig);
    if cardinality(string_to_array(v_def, v_old)) = 3 and strpos(v_def, v_new) = 0 then
      execute replace(v_def, v_old, v_new);
    elsif cardinality(string_to_array(v_def, v_new)) <> 3 or strpos(v_def, v_old) > 0 then
      raise exception 'Review the character allowlist in % before adding CH_FU / CH_ZHUAN', v_sig;
    end if;
  end loop;
end;
$$;

notify pgrst, 'reload schema';

commit;
