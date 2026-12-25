create or replace function private.footballino_finalize_league_pyramid(p_season_no integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_s record;
  v_div public.league_divisions%rowtype;
  v_target uuid;
  v_next uuid;
  v_champion uuid;
  v_count integer;
  v_moved integer := 0;
  v_done integer := 0;
begin
  if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
  if not exists(select 1 from public.league_seasons where season_no=p_season_no) then raise exception 'SEASON_NOT_FOUND'; end if;
  perform 1 from public.league_seasons where season_no=p_season_no order by division_id for update;
  if exists(select 1 from public.league_fixtures f join public.league_seasons s on s.id=f.season_id where s.season_no=p_season_no and f.status not in ('played','forfeit')) then
    raise exception 'SEASON_FIXTURES_INCOMPLETE';
  end if;
  for v_s in select s.* from public.league_seasons s where s.season_no=p_season_no and s.status<>'completed' order by s.division_id loop
    select * into v_div from public.league_divisions where id=v_s.division_id for update;
    select count(*) into v_count from public.league_entries where season_id=v_s.id;
    if v_count <> v_div.club_limit or v_count <> 10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
    if not exists(select 1 from public.league_fixtures where season_id=v_s.id) then raise exception 'FIXTURES_NOT_GENERATED'; end if;
    if exists(select 1 from public.league_season_history where season_id=v_s.id) then raise exception 'SEASON_ALREADY_FINALIZED'; end if;
    with scored as (
      select e.id,e.club_id,e.entry_status,
        count(f.id)::int played,
        coalesce(sum(case when f.home_club_id=e.club_id then f.home_goals else f.away_goals end),0)::int gf,
        coalesce(sum(case when f.home_club_id=e.club_id then f.away_goals else f.home_goals end),0)::int ga,
        coalesce(sum(case when (f.home_club_id=e.club_id and f.home_goals>f.away_goals) or (f.away_club_id=e.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)::int pts,
        coalesce(sum(case when f.home_club_id=e.club_id then f.home_yellow else f.away_yellow end),0)::int cards
      from public.league_entries e left join public.league_fixtures f on f.season_id=e.season_id and f.status in ('played','forfeit') and (f.home_club_id=e.club_id or f.away_club_id=e.club_id)
      where e.season_id=v_s.id group by e.id,e.club_id,e.entry_status
    ), ranked as (
      select sc.*,
        (select coalesce(sum(case when (f.home_club_id=sc.club_id and f.home_goals>f.away_goals) or (f.away_club_id=sc.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)
         from public.league_fixtures f join scored opp on opp.club_id=case when f.home_club_id=sc.club_id then f.away_club_id else f.home_club_id end
         where f.season_id=v_s.id and f.status in ('played','forfeit') and (f.home_club_id=sc.club_id or f.away_club_id=sc.club_id)
           and opp.pts=sc.pts and (opp.gf-opp.ga)=(sc.gf-sc.ga))::int h2h,
        row_number() over(order by sc.pts desc,(sc.gf-sc.ga) desc,
          (select coalesce(sum(case when (f.home_club_id=sc.club_id and f.home_goals>f.away_goals) or (f.away_club_id=sc.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)
           from public.league_fixtures f join scored opp on opp.club_id=case when f.home_club_id=sc.club_id then f.away_club_id else f.home_club_id end
           where f.season_id=v_s.id and f.status in ('played','forfeit') and (f.home_club_id=sc.club_id or f.away_club_id=sc.club_id)
             and opp.pts=sc.pts and (opp.gf-opp.ga)=(sc.gf-sc.ga)) desc,sc.cards asc,sc.club_id) rank_no
      from scored sc
    )
    update public.league_entries e set played=r.played,goals_for=r.gf,goals_against=r.ga,points=r.pts,yellow_cards=r.cards,final_rank=r.rank_no,
      wins=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals))),
      draws=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id)),
      losses=r.played-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals)))-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id))
    from ranked r where e.id=r.id;
    update public.league_entries set
      promoted=(final_rank<=v_div.promotion_slots and exists(select 1 from public.league_divisions d where d.tier=v_div.tier-1 and d.is_active) and entry_status='active'),
      relegated=(final_rank>(select count(*)-v_div.relegation_slots from public.league_entries x where x.season_id=v_s.id) and exists(select 1 from public.league_divisions d where d.tier=v_div.tier+1 and d.is_active) and entry_status='active')
    where season_id=v_s.id;
    select club_id into v_champion from public.league_entries where season_id=v_s.id order by final_rank limit 1;
    insert into public.league_season_history(season_id,division_id,season_no,final_table,champion_club_id)
    select v_s.id,v_s.division_id,p_season_no,coalesce(jsonb_agg(jsonb_build_object('rank',e.final_rank,'club_id',e.club_id,'points',e.points,'played',e.played,'gf',e.goals_for,'ga',e.goals_against,'gd',e.goals_for-e.goals_against,'yellow_cards',e.yellow_cards,'status',e.entry_status) order by e.final_rank),'[]'::jsonb),v_champion
    from public.league_entries e where e.season_id=v_s.id;
    insert into public.league_honors(club_id,season_id,division_id,honor_type) values(v_champion,v_s.id,v_s.division_id,'champion') on conflict do nothing;
    update public.league_seasons set status='completed',completed_at=now(),champion_club_id=v_champion where id=v_s.id;
    v_done:=v_done+1;
  end loop;
  for v_s in
    select e.*,d.tier from public.league_entries e join public.league_seasons s on s.id=e.season_id join public.league_divisions d on d.id=e.division_id
    where s.season_no=p_season_no and e.entry_status='active'
    order by e.promoted desc,e.relegated desc,e.final_rank
  loop
    v_target:=v_s.division_id;
    if v_s.promoted then
      select d.id into v_target from public.league_divisions d where d.tier=v_s.tier-1 and d.is_active
        and (select count(*) from public.league_entries e join public.league_seasons s on s.id=e.season_id where s.division_id=d.id and s.season_no=p_season_no+1)<d.club_limit
      order by (select count(*) from public.league_entries e join public.league_seasons s on s.id=e.season_id where s.division_id=d.id and s.season_no=p_season_no+1),d.id limit 1 for update;
    elsif v_s.relegated then
      select d.id into v_target from public.league_divisions d where d.tier=v_s.tier+1 and d.is_active
        and (select count(*) from public.league_entries e join public.league_seasons s on s.id=e.season_id where s.division_id=d.id and s.season_no=p_season_no+1)<d.club_limit
      order by (select count(*) from public.league_entries e join public.league_seasons s on s.id=e.season_id where s.division_id=d.id and s.season_no=p_season_no+1),d.id limit 1 for update;
    end if;
    if v_target is null then raise exception 'TARGET_DIVISION_NOT_CONFIGURED_OR_FULL'; end if;
    insert into public.league_seasons(division_id,season_no,status) values(v_target,p_season_no+1,'scheduled') on conflict(division_id,season_no) do nothing;
    select id into v_next from public.league_seasons where division_id=v_target and season_no=p_season_no+1;
    if exists(select 1 from public.league_entries where season_id=v_next and club_id=v_s.club_id) then raise exception 'CLUB_ALREADY_MOVED_THIS_SEASON'; end if;
    insert into public.league_entries(season_id,division_id,club_id,owner_id) values(v_next,v_target,v_s.club_id,v_s.owner_id);
    if v_s.promoted or v_s.relegated then
      insert into public.league_honors(club_id,season_id,division_id,honor_type) values(v_s.club_id,v_s.season_id,v_s.division_id,case when v_s.promoted then 'promoted' else 'relegated' end) on conflict do nothing;
      v_moved:=v_moved+1;
    end if;
  end loop;
  return jsonb_build_object('ok',true,'season_no',p_season_no,'divisions_completed',v_done,'clubs_moved',v_moved);
end
$function$;