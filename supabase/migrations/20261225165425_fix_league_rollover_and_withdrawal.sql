-- Correct season rollover: carry every active club, not only movers; withdrawals finish the current schedule and exit the pyramid.
create or replace function private.footballino_generate_league_fixtures(p_season_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_season public.league_seasons%rowtype; v_div public.league_divisions%rowtype; v_ids uuid[]; v_round integer; v_i integer; v_tmp uuid; v_n integer:=0; v_sat date; v_day integer; v_hour integer;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 select * into v_season from public.league_seasons where id=p_season_id for update;
 if not found then raise exception 'SEASON_NOT_FOUND'; end if;
 if v_season.status<>'scheduled' then raise exception 'SEASON_NOT_SCHEDULED'; end if;
 select * into v_div from public.league_divisions where id=v_season.division_id;
 select array_agg(club_id order by club_id) into v_ids from public.league_entries where season_id=p_season_id and entry_status<>'removed';
 if coalesce(array_length(v_ids,1),0)<>10 or v_div.club_limit<>10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
 if exists(select 1 from public.league_fixtures where season_id=p_season_id) then raise exception 'FIXTURES_ALREADY_EXIST'; end if;
 v_sat:=current_date + ((6-extract(dow from current_date)::integer+7)%7);
 for v_round in 1..9 loop
   v_day:=case v_round when 1 then 0 when 2 then 0 when 3 then 1 when 4 then 1 when 5 then 2 when 6 then 3 when 7 then 4 when 8 then 5 else 5 end;
   v_hour:=case when v_round in (1,3,5,6,7,8) then 14 else 18 end;
   for v_i in 1..5 loop
     if v_round%2=1 then
       insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
       values(p_season_id,v_div.id,v_round,v_i,v_ids[v_i],v_ids[11-v_i],
         (v_sat+v_day)::timestamp + make_interval(hours=>v_hour,mins=>floor(random()*45)::integer));
     else
       insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
       values(p_season_id,v_div.id,v_round,v_i,v_ids[11-v_i],v_ids[v_i],
         (v_sat+v_day)::timestamp + make_interval(hours=>v_hour,mins=>floor(random()*45)::integer));
     end if;
     v_n:=v_n+1;
   end loop;
   v_tmp:=v_ids[10];
   for v_i in reverse 10..3 loop v_ids[v_i]:=v_ids[v_i-1]; end loop;
   v_ids[2]:=v_tmp;
 end loop;
 update public.league_seasons set status='running',starts_at=now() where id=p_season_id;
 return v_n;
end $$;

create or replace function private.footballino_finalize_league_pyramid(p_season_no integer)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_s record; v_div public.league_divisions%rowtype; v_target uuid; v_next uuid; v_moved integer:=0; v_done integer:=0;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if not exists(select 1 from public.league_seasons where season_no=p_season_no) then raise exception 'SEASON_NOT_FOUND'; end if;
 perform 1 from public.league_seasons where season_no=p_season_no order by division_id for update;
 if exists(select 1 from public.league_seasons where season_no=p_season_no and status<>'completed' and not exists(select 1 from public.league_fixtures f where f.season_id=league_seasons.id)) then raise exception 'FIXTURES_NOT_GENERATED'; end if;
 if exists(select 1 from public.league_fixtures f join public.league_seasons s on s.id=f.season_id where s.season_no=p_season_no and f.status not in ('played','forfeit')) then raise exception 'SEASON_FIXTURES_INCOMPLETE'; end if;
 for v_s in select * from public.league_seasons where season_no=p_season_no and status<>'completed' order by division_id loop
   select * into v_div from public.league_divisions where id=v_s.division_id for update;
   if exists(select 1 from public.league_season_history where season_id=v_s.id) then raise exception 'SEASON_ALREADY_FINALIZED'; end if;
   with scored as (
     select e.id,e.club_id,e.entry_status,
       count(f.id)::int played,
       coalesce(sum(case when f.home_club_id=e.club_id then f.home_goals else f.away_goals end),0)::int gf,
       coalesce(sum(case when f.home_club_id=e.club_id then f.away_goals else f.home_goals end),0)::int ga,
       coalesce(sum(case when (f.home_club_id=e.club_id and f.home_goals>f.away_goals) or (f.away_club_id=e.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)::int pts,
       coalesce(sum(case when f.home_club_id=e.club_id then f.home_yellow+f.home_red else f.away_yellow+f.away_red end),0)::int cards
     from public.league_entries e left join public.league_fixtures f on f.season_id=e.season_id and f.status in ('played','forfeit') and (f.home_club_id=e.club_id or f.away_club_id=e.club_id)
     where e.season_id=v_s.id group by e.id,e.club_id,e.entry_status
   ), ranked as (
     select sc.*,row_number() over(order by pts desc,(gf-ga) desc,
       (select coalesce(sum(case when (f.home_club_id=sc.club_id and f.home_goals>f.away_goals) or (f.away_club_id=sc.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)
        from public.league_fixtures f where f.season_id=v_s.id and f.status in ('played','forfeit')
        and ((f.home_club_id=sc.club_id and f.away_club_id in (select r.club_id from scored r where r.pts=sc.pts and r.gf-r.ga=sc.gf-sc.ga))
          or (f.away_club_id=sc.club_id and f.home_club_id in (select r.club_id from scored r where r.pts=sc.pts and r.gf-r.ga=sc.gf-sc.ga)))) desc,
       cards asc,gf desc,club_id) rank_no from scored sc
   )
   update public.league_entries e set played=r.played,goals_for=r.gf,goals_against=r.ga,points=r.pts,final_rank=r.rank_no,
     wins=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals))),
     draws=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id)),
     losses=r.played-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals)))-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id))
   from ranked r where e.id=r.id;
   update public.league_entries set promoted=(final_rank<=v_div.promotion_slots and exists(select 1 from public.league_divisions d where d.tier=v_div.tier-1 and d.is_active) and entry_status='active'),
     relegated=(final_rank>(select count(*)-v_div.relegation_slots from public.league_entries x where x.season_id=v_s.id) and exists(select 1 from public.league_divisions d where d.tier=v_div.tier+1 and d.is_active) and entry_status='active')
     where season_id=v_s.id;
   select club_id into v_s.champion_club_id from public.league_entries where season_id=v_s.id order by final_rank limit 1;
   insert into public.league_season_history(season_id,division_id,season_no,final_table,champion_club_id)
   select v_s.id,v_s.division_id,p_season_no,
     coalesce(jsonb_agg(jsonb_build_object('rank',e.final_rank,'club_id',e.club_id,'points',e.points,'played',e.played,'gf',e.goals_for,'ga',e.goals_against,'gd',e.goals_for-e.goals_against,'status',e.entry_status) order by e.final_rank),'[]'::jsonb),v_s.champion_club_id
   from public.league_entries e where e.season_id=v_s.id;
   insert into public.league_honors(club_id,season_id,division_id,honor_type) values(v_s.champion_club_id,v_s.id,v_s.division_id,'champion') on conflict do nothing;
   update public.league_seasons set status='completed',completed_at=now(),champion_club_id=v_s.champion_club_id where id=v_s.id;
   v_done:=v_done+1;
 end loop;
 -- Carry every active club into the next season in its resulting tier; withdrawn clubs finish this season but leave the pyramid.
 for v_s in
   select e.*,s.season_no,d.tier from public.league_entries e join public.league_seasons s on s.id=e.season_id join public.league_divisions d on d.id=e.division_id
   where s.season_no=p_season_no and e.entry_status='active'
 loop
   v_target:=case when v_s.promoted then (select id from public.league_divisions where tier=v_s.tier-1 and is_active)
                  when v_s.relegated then (select id from public.league_divisions where tier=v_s.tier+1 and is_active)
                  else v_s.division_id end;
   if v_target is null then raise exception 'TARGET_DIVISION_NOT_CONFIGURED'; end if;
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
end $$;

create or replace function private.footballino_withdraw_league_club(p_season_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_entry public.league_entries%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select e.* into v_entry from public.league_entries e join public.clubs c on c.id=e.club_id
 where e.season_id=p_season_id and c.owner_id=v_uid and e.entry_status='active' for update of e;
 if not found then raise exception 'ACTIVE_LEAGUE_ENTRY_NOT_FOUND'; end if;
 if (select status from public.league_seasons where id=p_season_id)<>'running' then raise exception 'SEASON_NOT_RUNNING'; end if;
 update public.league_entries set entry_status='withdrawn' where id=v_entry.id;
 return jsonb_build_object('ok',true,'remaining_fixtures',(select count(*) from public.league_fixtures where season_id=p_season_id and status='scheduled' and (home_club_id=v_entry.club_id or away_club_id=v_entry.club_id)),'will_exit_after_season',true);
end $$;
create or replace function public.footballino_withdraw_league_club(p_season_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_withdraw_league_club($1) $$;
revoke all on function private.footballino_withdraw_league_club(uuid) from public,anon;
grant execute on function private.footballino_withdraw_league_club(uuid) to authenticated;
revoke all on function public.footballino_withdraw_league_club(uuid) from public,anon;
grant execute on function public.footballino_withdraw_league_club(uuid) to authenticated;
