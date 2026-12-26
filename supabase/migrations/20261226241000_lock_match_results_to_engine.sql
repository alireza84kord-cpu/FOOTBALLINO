-- Match scores and match events are owned by the automated match engine only.
-- Authenticated users, including Support administrators and moderators, cannot write results.
create or replace function private.footballino_record_league_result(
 p_fixture_id uuid,p_home_goals smallint,p_away_goals smallint,
 p_home_yellow smallint default 0,p_away_yellow smallint default 0,
 p_home_red smallint default 0,p_away_red smallint default 0
) returns boolean
language plpgsql
security definer
set search_path=''
as $$
declare v_fixture public.league_fixtures%rowtype;
begin
 if auth.uid() is not null then raise exception 'MATCH_RESULTS_SYSTEM_ONLY'; end if;
 if p_home_goals<0 or p_away_goals<0 or p_home_yellow<0 or p_away_yellow<0 or p_home_red<0 or p_away_red<0 then raise exception 'INVALID_MATCH_STATS'; end if;
 select * into v_fixture from public.league_fixtures where id=p_fixture_id for update;
 if not found then raise exception 'FIXTURE_NOT_FOUND'; end if;
 if v_fixture.status not in ('scheduled','live') then raise exception 'FIXTURE_ALREADY_FINAL'; end if;
 if exists(select 1 from public.league_fixtures f where f.season_id=v_fixture.season_id and f.round_no<v_fixture.round_no and f.status not in ('played','forfeit')) then raise exception 'PREVIOUS_ROUND_INCOMPLETE'; end if;
 update public.league_fixtures set status='played',home_goals=p_home_goals,away_goals=p_away_goals,
 home_yellow=p_home_yellow,away_yellow=p_away_yellow,home_red=p_home_red,away_red=p_away_red,played_at=now()
 where id=p_fixture_id;
 return true;
end
$$;
revoke all on function private.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon,authenticated;
grant execute on function private.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) to service_role;
revoke all on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon,authenticated;
grant execute on function public.footballino_record_league_result(uuid,smallint,smallint,smallint,smallint,smallint,smallint) to service_role;

create or replace function public.footballino_cup_record_result(
 p_fixture_id uuid,p_goals_a integer,p_goals_b integer,
 p_penalties_a integer default null,p_penalties_b integer default null
) returns void
language plpgsql
security definer
set search_path=''
as $$
declare f public.cup_fixtures%rowtype;v_winner uuid;
begin
 if auth.uid() is not null then raise exception 'MATCH_RESULTS_SYSTEM_ONLY'; end if;
 if p_goals_a is null or p_goals_b is null or p_goals_a<0 or p_goals_b<0 or p_goals_a>20 or p_goals_b>20 then raise exception 'INVALID_SCORE'; end if;
 select * into f from public.cup_fixtures where id=p_fixture_id for update;
 if not found or f.status<>'scheduled' or f.club_a_id is null or f.club_b_id is null then raise exception 'FIXTURE_NOT_AVAILABLE'; end if;
 if p_goals_a=p_goals_b then
  if p_penalties_a is null or p_penalties_b is null or p_penalties_a=p_penalties_b or p_penalties_a<0 or p_penalties_b<0 then raise exception 'PENALTIES_REQUIRED'; end if;
  v_winner:=case when p_penalties_a>p_penalties_b then f.club_a_id else f.club_b_id end;
 else v_winner:=case when p_goals_a>p_goals_b then f.club_a_id else f.club_b_id end; end if;
 update public.cup_fixtures set goals_a=p_goals_a,goals_b=p_goals_b,penalties_a=p_penalties_a,penalties_b=p_penalties_b,winner_club_id=v_winner,status='played' where id=f.id;
 perform public.footballino_cup_propagate_byes(f.cup_id,f.round_no+1,(f.match_no+1)/2);
 if not exists(select 1 from public.cup_fixtures where cup_id=f.cup_id and status='scheduled' and club_a_id is not null and club_b_id is not null) and not exists(select 1 from public.cup_fixtures where cup_id=f.cup_id and status='scheduled') then
  update public.cup_competitions set status='completed',champion_club_id=v_winner,completed_at=now() where id=f.cup_id;
 end if;
end
$$;
revoke all on function public.footballino_cup_record_result(uuid,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.footballino_cup_record_result(uuid,integer,integer,integer,integer) to service_role;
