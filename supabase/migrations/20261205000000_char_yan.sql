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
