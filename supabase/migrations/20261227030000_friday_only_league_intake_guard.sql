-- Restrict human league intake to the Friday league-allocation window (Asia/Tehran).
-- Existing support-account exclusion is retained in every human-entry query.
do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_maintain_leagues()'::regprocedure);
 v_def:=replace(v_def,
  'where c.status=''active'' and not c.is_ai_team and p.username<>''support''',
  'where c.status=''active'' and not c.is_ai_team and p.username<>''support''' || chr(10) || '   and extract(dow from timezone(''Asia/Tehran'',now()))::integer=5');
 if position('extract(dow from timezone(''Asia/Tehran'',now()))::integer=5' in v_def)=0 then
  raise exception 'FRIDAY_ONLY_REGISTRATION_PATCH_FAILED';
 end if;
 execute v_def;
end $$;
select private.footballino_maintain_leagues();
