create or replace function public.footballino_record_league_result(
 p_fixture_id uuid,p_home_goals smallint,p_away_goals smallint,
 p_home_yellow smallint default 0,p_away_yellow smallint default 0,
 p_home_red smallint default 0,p_away_red smallint default 0
)
returns boolean language sql security definer set search_path=''
as $$ select private.footballino_record_league_result($1,$2,$3,$4,$5,$6,$7) $$;
revoke all on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon,authenticated;
grant execute on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) to service_role;