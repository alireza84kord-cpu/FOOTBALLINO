-- Footballino online league pyramid: persistent seasons, immutable fixtures, atomic tier transitions.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.league_divisions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier smallint not null unique check (tier between 1 and 20),
  club_limit smallint not null default 10 check (club_limit between 2 and 40),
  promotion_slots smallint not null default 2 check (promotion_slots >= 0),
  relegation_slots smallint not null default 2 check (relegation_slots >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.league_seasons (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.league_divisions(id),
  season_no integer not null check (season_no > 0),
  status text not null default 'scheduled' check(status in ('scheduled','running','completed')),
  starts_at timestamptz,
  completed_at timestamptz,
  champion_club_id uuid references public.clubs(id),
  created_at timestamptz not null default now(),
  unique(division_id,season_no)
);
create table if not exists public.league_entries (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.league_seasons(id) on delete cascade,
  division_id uuid not null references public.league_divisions(id),
  club_id uuid not null references public.clubs(id),
  owner_id uuid not null references auth.users(id),
  entry_status text not null default 'active' check(entry_status in ('active','withdrawn','removed')),
  final_rank smallint,
  points integer not null default 0,
  played smallint not null default 0,
  wins smallint not null default 0,
  draws smallint not null default 0,
  losses smallint not null default 0,
  goals_for smallint not null default 0,
  goals_against smallint not null default 0,
  yellow_cards smallint not null default 0,
  red_cards smallint not null default 0,
  promoted boolean not null default false,
  relegated boolean not null default false,
  created_at timestamptz not null default now(),
  unique(season_id,club_id),
  unique(season_id,owner_id)
);
create table if not exists public.league_fixtures (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.league_seasons(id) on delete cascade,
  division_id uuid not null references public.league_divisions(id),
  round_no smallint not null check(round_no between 1 and 39),
  match_order smallint not null check(match_order between 1 and 20),
  home_club_id uuid not null references public.clubs(id),
  away_club_id uuid not null references public.clubs(id),
  kickoff_at timestamptz,
  status text not null default 'scheduled' check(status in ('scheduled','live','played','forfeit')),
  home_goals smallint,
  away_goals smallint,
  home_yellow smallint not null default 0,
  away_yellow smallint not null default 0,
  home_red smallint not null default 0,
  away_red smallint not null default 0,
  played_at timestamptz,
  created_at timestamptz not null default now(),
  check(home_club_id <> away_club_id),
  check((status not in ('played','forfeit')) or (home_goals is not null and away_goals is not null)),
  unique(season_id,round_no,match_order),
  unique(season_id,home_club_id,away_club_id)
);
create table if not exists public.league_season_history (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null unique references public.league_seasons(id),
  division_id uuid not null references public.league_divisions(id),
  season_no integer not null,
  final_table jsonb not null,
  champion_club_id uuid references public.clubs(id),
  completed_at timestamptz not null default now()
);
create table if not exists public.league_honors (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id),
  season_id uuid not null references public.league_seasons(id),
  division_id uuid not null references public.league_divisions(id),
  honor_type text not null check(honor_type in ('champion','promoted','relegated')),
  created_at timestamptz not null default now(),
  unique(club_id,season_id,honor_type)
);

create index if not exists league_seasons_status_idx on public.league_seasons(status,season_no);
create index if not exists league_entries_club_idx on public.league_entries(club_id,created_at desc);
create index if not exists league_entries_division_season_rank_idx on public.league_entries(division_id,season_id,final_rank);
create index if not exists league_fixtures_round_idx on public.league_fixtures(season_id,round_no,status);
create index if not exists league_fixtures_club_idx on public.league_fixtures(home_club_id,away_club_id,season_id);

alter table public.league_divisions enable row level security;
alter table public.league_seasons enable row level security;
alter table public.league_entries enable row level security;
alter table public.league_fixtures enable row level security;
alter table public.league_season_history enable row level security;
alter table public.league_honors enable row level security;

revoke all on public.league_divisions,public.league_seasons,public.league_entries,public.league_fixtures,public.league_season_history,public.league_honors from anon,authenticated;
grant select on public.league_divisions,public.league_seasons,public.league_entries,public.league_fixtures,public.league_season_history,public.league_honors to authenticated;

drop policy if exists league_divisions_read on public.league_divisions;
create policy league_divisions_read on public.league_divisions for select to authenticated using (true);
drop policy if exists league_seasons_read on public.league_seasons;
create policy league_seasons_read on public.league_seasons for select to authenticated using (true);
drop policy if exists league_entries_read on public.league_entries;
create policy league_entries_read on public.league_entries for select to authenticated using (true);
drop policy if exists league_fixtures_read on public.league_fixtures;
create policy league_fixtures_read on public.league_fixtures for select to authenticated using (true);
drop policy if exists league_history_read on public.league_season_history;
create policy league_history_read on public.league_season_history for select to authenticated using (true);
drop policy if exists league_honors_read on public.league_honors;
create policy league_honors_read on public.league_honors for select to authenticated using (true);

-- Entry RPC: users can enter only their own club; the first available configured division is chosen.
create or replace function private.footballino_join_league()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_div public.league_divisions%rowtype; v_season public.league_seasons%rowtype; v_count integer;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid and status='active' for update;
 if not found then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;
 if exists(select 1 from public.league_entries e join public.league_seasons s on s.id=e.season_id where e.club_id=v_club.id and s.status<>'completed') then raise exception 'CLUB_ALREADY_IN_LEAGUE'; end if;
 for v_div in select * from public.league_divisions where is_active order by tier desc loop
   select count(*) into v_count from public.league_entries e join public.league_seasons s on s.id=e.season_id where e.division_id=v_div.id and s.status<>'completed';
   if v_count < v_div.club_limit then
     select * into v_season from public.league_seasons where division_id=v_div.id and status in ('scheduled','running') order by season_no desc limit 1;
     if not found then
       insert into public.league_seasons(division_id,season_no,status)
       values(v_div.id,coalesce((select max(season_no)+1 from public.league_seasons where division_id=v_div.id),1),'scheduled')
       returning * into v_season;
     end if;
     insert into public.league_entries(season_id,division_id,club_id,owner_id)
     values(v_season.id,v_div.id,v_club.id,v_uid);
     return jsonb_build_object('ok',true,'division_id',v_div.id,'division_name',v_div.name,'tier',v_div.tier,'season_id',v_season.id);
   end if;
 end loop;
 raise exception 'NO_LEAGUE_CAPACITY';
end $$;

-- Admin-only fixture creation: round robin, exactly five fixtures per round for ten clubs.
create or replace function private.footballino_generate_league_fixtures(p_season_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_season public.league_seasons%rowtype; v_div public.league_divisions%rowtype; v_ids uuid[]; v_round integer; v_i integer; v_tmp uuid; v_n integer:=0; v_kickoff timestamptz;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 select * into v_season from public.league_seasons where id=p_season_id for update;
 if not found then raise exception 'SEASON_NOT_FOUND'; end if;
 if v_season.status<>'scheduled' then raise exception 'SEASON_NOT_SCHEDULED'; end if;
 select * into v_div from public.league_divisions where id=v_season.division_id;
 select array_agg(club_id order by club_id) into v_ids from public.league_entries where season_id=p_season_id and entry_status<>'removed';
 if coalesce(array_length(v_ids,1),0)<>10 or v_div.club_limit<>10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
 if exists(select 1 from public.league_fixtures where season_id=p_season_id) then raise exception 'FIXTURES_ALREADY_EXIST'; end if;
 for v_round in 1..9 loop
   for v_i in 1..5 loop
     v_kickoff:=date_trunc('day',now()) + ((v_round-1)*interval '1 day') + ((14+floor(random()*7))::text||' hours')::interval;
     if v_round%2=1 then
       insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
       values(p_season_id,v_div.id,v_round,v_i,v_ids[v_i],v_ids[11-v_i],v_kickoff);
     else
       insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
       values(p_season_id,v_div.id,v_round,v_i,v_ids[11-v_i],v_ids[v_i],v_kickoff);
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

-- Season finalization is one transaction: verifies every match, freezes tables/history,
-- and applies promotion/relegation without allowing a club to move twice.
create or replace function private.footballino_finalize_league_pyramid(p_season_no integer)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_s record; v_div public.league_divisions%rowtype; v_top integer; v_bottom integer; v_count integer; v_payload jsonb:='[]'::jsonb; v_moved integer:=0;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if exists(select 1 from public.league_seasons where season_no=p_season_no and status<>'completed') then
   if exists(select 1 from public.league_fixtures f join public.league_seasons s on s.id=f.season_id where s.season_no=p_season_no and f.status not in ('played','forfeit')) then raise exception 'SEASON_FIXTURES_INCOMPLETE'; end if;
 end if;
 if not exists(select 1 from public.league_seasons where season_no=p_season_no) then raise exception 'SEASON_NOT_FOUND'; end if;
 perform 1 from public.league_seasons where season_no=p_season_no order by division_id for update;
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
     select *,row_number() over(order by pts desc,(gf-ga) desc,
       (select coalesce(sum(case when (f.home_club_id=scored.club_id and f.home_goals>f.away_goals) or (f.away_club_id=scored.club_id and f.away_goals>f.home_goals) then 3 when f.home_goals=f.away_goals then 1 else 0 end),0)
        from public.league_fixtures f where f.season_id=v_s.id and f.status in ('played','forfeit')
        and ((f.home_club_id=scored.club_id and f.away_club_id in (select r.club_id from scored r where r.pts=scored.pts and r.gf-r.ga=scored.gf-scored.ga))
          or (f.away_club_id=scored.club_id and f.home_club_id in (select r.club_id from scored r where r.pts=scored.pts and r.gf-r.ga=scored.gf-scored.ga)))) desc,
       cards asc,gf desc,club_id) rank_no
     from scored
   )
   update public.league_entries e set played=r.played,goals_for=r.gf,goals_against=r.ga,points=r.pts,final_rank=r.rank_no,
     wins=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals))),
     draws=(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id)),
     losses=r.played-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and ((f.home_club_id=r.club_id and f.home_goals>f.away_goals) or (f.away_club_id=r.club_id and f.away_goals>f.home_goals)))-(select count(*) from public.league_fixtures f where f.season_id=v_s.id and f.home_goals=f.away_goals and (f.home_club_id=r.club_id or f.away_club_id=r.club_id))
   from ranked r where e.id=r.id;
   select club_id into v_s.champion_club_id from public.league_entries where season_id=v_s.id order by final_rank limit 1;
   select jsonb_agg(jsonb_build_object('rank',final_rank,'club_id',club_id,'points',points,'played',played,'gf',goals_for,'ga',goals_against,'gd',goals_for-goals_against,'status',entry_status) order by final_rank) into v_payload from public.league_entries where season_id=v_s.id;
   insert into public.league_season_history(season_id,division_id,season_no,final_table,champion_club_id)
   values(v_s.id,v_s.division_id,p_season_no,coalesce(v_payload,'[]'::jsonb),v_s.champion_club_id);
   insert into public.league_honors(club_id,season_id,division_id,honor_type)
   values(v_s.champion_club_id,v_s.id,v_s.division_id,'champion') on conflict do nothing;
   update public.league_seasons set status='completed',completed_at=now(),champion_club_id=v_s.champion_club_id where id=v_s.id;
 end loop;
 -- Only after all divisions are frozen do movement decisions run. A unique active entry prevents double moves.
 for v_div in select * from public.league_divisions where is_active order by tier loop
   select count(*) into v_count from public.league_divisions where is_active and tier=v_div.tier+1;
   if v_count>0 then
     update public.league_entries e set promoted=true
     where e.division_id=v_div.id and e.season_id in(select id from public.league_seasons where season_no=p_season_no)
       and e.final_rank<=v_div.promotion_slots and e.entry_status='active';
   end if;
   select count(*) into v_count from public.league_divisions where is_active and tier=v_div.tier-1;
   if v_count>0 then
     update public.league_entries e set relegated=true
     where e.division_id=v_div.id and e.season_id in(select id from public.league_seasons where season_no=p_season_no)
       and e.final_rank>(select count(*)-v_div.relegation_slots from public.league_entries x where x.season_id=e.season_id) and e.entry_status='active';
   end if;
 end loop;
 -- Create next-season entries in the adjacent tier, one club can only be moved once.
 for v_s in select e.*,s.season_no from public.league_entries e join public.league_seasons s on s.id=e.season_id where s.season_no=p_season_no and (e.promoted or e.relegated) loop
   if exists(select 1 from public.league_entries x join public.league_seasons ns on ns.id=x.season_id where x.club_id=v_s.club_id and ns.status<>'completed') then raise exception 'CLUB_ALREADY_MOVED_THIS_SEASON'; end if;
   select * into v_div from public.league_divisions where id=v_s.division_id;
   insert into public.league_seasons(division_id,season_no,status)
   values(case when v_s.promoted then (select id from public.league_divisions where tier=v_div.tier-1 and is_active) else (select id from public.league_divisions where tier=v_div.tier+1 and is_active) end,p_season_no+1,'scheduled')
   on conflict(division_id,season_no) do nothing;
   insert into public.league_entries(season_id,division_id,club_id,owner_id)
   select ns.id,ns.division_id,v_s.club_id,v_s.owner_id from public.league_seasons ns
   where ns.division_id=case when v_s.promoted then (select id from public.league_divisions where tier=v_div.tier-1 and is_active) else (select id from public.league_divisions where tier=v_div.tier+1 and is_active) end and ns.season_no=p_season_no+1
   on conflict(season_id,club_id) do nothing;
   insert into public.league_honors(club_id,season_id,division_id,honor_type)
   values(v_s.club_id,v_s.season_id,v_s.division_id,case when v_s.promoted then 'promoted' else 'relegated' end) on conflict do nothing;
   v_moved:=v_moved+1;
 end loop;
 return jsonb_build_object('ok',true,'season_no',p_season_no,'clubs_moved',v_moved);
end $$;

create or replace function public.footballino_join_league()
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_join_league() $$;
create or replace function public.footballino_generate_league_fixtures(p_season_id uuid)
returns integer language sql security invoker set search_path=''
as $$ select private.footballino_generate_league_fixtures($1) $$;
create or replace function public.footballino_finalize_league_pyramid(p_season_no integer)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_finalize_league_pyramid($1) $$;

revoke all on function private.footballino_join_league() from public,anon;
revoke all on function private.footballino_generate_league_fixtures(uuid) from public,anon,authenticated;
revoke all on function private.footballino_finalize_league_pyramid(integer) from public,anon,authenticated;
grant execute on function private.footballino_join_league() to authenticated;
grant execute on function private.footballino_generate_league_fixtures(uuid) to authenticated;
grant execute on function private.footballino_finalize_league_pyramid(integer) to authenticated;
revoke all on function public.footballino_join_league() from public,anon;
revoke all on function public.footballino_generate_league_fixtures(uuid) from public,anon;
revoke all on function public.footballino_finalize_league_pyramid(integer) from public,anon;
grant execute on function public.footballino_join_league() to authenticated;
grant execute on function public.footballino_generate_league_fixtures(uuid) to authenticated;
grant execute on function public.footballino_finalize_league_pyramid(integer) to authenticated;
