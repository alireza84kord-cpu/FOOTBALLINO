do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_finalize_league_pyramid(integer)'::regprocedure);
 v_def:=replace(v_def,
  'relegated=(final_rank>(select count(*)-v_div.relegation_slots from public.league_entries x where x.season_id=v_s.id)',
  'relegated=(final_rank>((select count(*) from public.league_entries x where x.season_id=v_s.id and x.entry_status=''active'')-v_div.relegation_slots)');
 if position('x.entry_status=''active'')-v_div.relegation_slots' in v_def)=0 then
  raise exception 'ACTIVE_RELEGATION_COUNT_PATCH_FAILED';
 end if;
 execute v_def;
end $$;