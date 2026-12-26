alter table public.league_player_season_totals drop constraint if exists league_player_season_totals_pkey;
alter table public.league_player_season_totals add constraint league_player_season_totals_pkey primary key(season_id,player_id);
do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('public.footballino_record_match_player_stats(uuid,jsonb,uuid[])'::regprocedure);
 if position('on conflict(season_id,club_id,player_id)' in v_def)>0 then
  v_def:=replace(v_def,'on conflict(season_id,club_id,player_id) do update set','on conflict(season_id,player_id) do update set club_id=excluded.club_id,');
  execute v_def;
 end if;
end $$;