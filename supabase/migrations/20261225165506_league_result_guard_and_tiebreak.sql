-- Result recording is server/admin-only and enforces round ordering; yellow cards alone break ties.
create or replace function private.footballino_record_league_result(
 p_fixture_id uuid,p_home_goals smallint,p_away_goals smallint,
 p_home_yellow smallint default 0,p_away_yellow smallint default 0,
 p_home_red smallint default 0,p_away_red smallint default 0
)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_fixture public.league_fixtures%rowtype;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if p_home_goals<0 or p_away_goals<0 or p_home_yellow<0 or p_away_yellow<0 or p_home_red<0 or p_away_red<0 then raise exception 'INVALID_MATCH_STATS'; end if;
 select * into v_fixture from public.league_fixtures where id=p_fixture_id for update;
 if not found then raise exception 'FIXTURE_NOT_FOUND'; end if;
 if v_fixture.status not in ('scheduled','live') then raise exception 'FIXTURE_ALREADY_FINAL'; end if;
 if exists(select 1 from public.league_fixtures f where f.season_id=v_fixture.season_id and f.round_no<v_fixture.round_no and f.status not in ('played','forfeit')) then raise exception 'PREVIOUS_ROUND_INCOMPLETE'; end if;
 update public.league_fixtures set status='played',home_goals=p_home_goals,away_goals=p_away_goals,
   home_yellow=p_home_yellow,away_yellow=p_away_yellow,home_red=p_home_red,away_red=p_away_red,played_at=now()
 where id=p_fixture_id;
 return true;
end $$;
create or replace function public.footballino_record_league_result(
 p_fixture_id uuid,p_home_goals smallint,p_away_goals smallint,
 p_home_yellow smallint default 0,p_away_yellow smallint default 0,
 p_home_red smallint default 0,p_away_red smallint default 0
)
returns boolean language sql security invoker set search_path=''
as $$ select private.footballino_record_league_result($1,$2,$3,$4,$5,$6,$7) $$;
revoke all on function private.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon,authenticated;
grant execute on function private.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) to authenticated;
revoke all on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon;
grant execute on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) to authenticated;
