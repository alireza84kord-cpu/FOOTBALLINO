create table if not exists public.league_player_match_stats(
 fixture_id uuid not null references public.league_fixtures(id) on delete cascade,
 season_id uuid not null references public.league_seasons(id) on delete cascade,
 division_id uuid not null references public.league_divisions(id),
 club_id uuid not null references public.clubs(id),
 player_id uuid not null references public.players(id),
 goals smallint not null default 0 check(goals>=0),
 assists smallint not null default 0 check(assists>=0),
 appearances smallint not null default 1 check(appearances between 0 and 1),
 created_at timestamptz not null default now(),
 primary key(fixture_id,player_id)
);
alter table public.league_player_match_stats enable row level security;
drop policy if exists league_player_match_stats_public_read on public.league_player_match_stats;
drop policy if exists league_player_match_stats_support_read on public.league_player_match_stats;
create policy league_player_match_stats_support_read on public.league_player_match_stats for select to authenticated using(public.footballino_is_admin());
grant select on public.league_player_match_stats to authenticated;
grant all on public.league_player_match_stats to service_role;

drop view if exists public.league_player_leaderboard;
create table if not exists public.league_player_season_totals(
 season_id uuid not null references public.league_seasons(id) on delete cascade,
 division_id uuid not null references public.league_divisions(id),
 club_id uuid not null references public.clubs(id),
 player_id uuid not null references public.players(id),
 player_name text not null,club_name text not null,
 goals integer not null default 0 check(goals>=0),
 assists integer not null default 0 check(assists>=0),
 appearances integer not null default 0 check(appearances>=0),
 updated_at timestamptz not null default now(),
 primary key(season_id,player_id)
);
alter table public.league_player_season_totals enable row level security;
drop policy if exists league_player_season_totals_public_read on public.league_player_season_totals;
create policy league_player_season_totals_public_read on public.league_player_season_totals for select to anon,authenticated using(true);
grant select on public.league_player_season_totals to anon,authenticated;
grant all on public.league_player_season_totals to service_role;

create or replace function public.footballino_record_match_player_stats(p_fixture_id uuid,p_events jsonb,p_player_ids uuid[])
returns integer language plpgsql security definer set search_path=''
as $$
declare v_fixture public.league_fixtures%rowtype;v_inserted integer;
begin
 select * into v_fixture from public.league_fixtures where id=p_fixture_id;
 if not found or v_fixture.status not in ('played','forfeit') then raise exception 'FIXTURE_NOT_FINAL'; end if;
 insert into public.league_player_match_stats(fixture_id,season_id,division_id,club_id,player_id,goals,assists,appearances)
 select p_fixture_id,v_fixture.season_id,v_fixture.division_id,p.club_id,p.id,
  (select count(*) from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) e where e->>'type'='goal' and e->>'player_id'=p.id::text)::smallint,
  (select count(*) from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) e where e->>'type'='goal' and e->>'assist_player_id'=p.id::text)::smallint,1
 from public.players p where p.id=any(coalesce(p_player_ids,'{}'::uuid[]))
 on conflict(fixture_id,player_id) do nothing;
 get diagnostics v_inserted=row_count;
 if v_inserted>0 then
  insert into public.league_player_season_totals(season_id,division_id,club_id,player_id,player_name,club_name,goals,assists,appearances,updated_at)
  select ms.season_id,ms.division_id,ms.club_id,ms.player_id,p.full_name,c.name,
   sum(ms.goals)::integer,sum(ms.assists)::integer,sum(ms.appearances)::integer,now()
  from public.league_player_match_stats ms
  join public.players p on p.id=ms.player_id
  join public.clubs c on c.id=ms.club_id
  where ms.fixture_id=p_fixture_id
  group by ms.season_id,ms.division_id,ms.club_id,ms.player_id,p.full_name,c.name
  on conflict(season_id,player_id) do update set
   club_id=excluded.club_id,goals=public.league_player_season_totals.goals+excluded.goals,
   assists=public.league_player_season_totals.assists+excluded.assists,
   appearances=public.league_player_season_totals.appearances+excluded.appearances,
   player_name=excluded.player_name,club_name=excluded.club_name,updated_at=now();
 end if;
 return v_inserted;
end $$;
revoke all on function public.footballino_record_match_player_stats(uuid,jsonb,uuid[]) from public,anon,authenticated;
grant execute on function public.footballino_record_match_player_stats(uuid,jsonb,uuid[]) to service_role;

create table if not exists public.league_division_rewards(
 division_id uuid primary key references public.league_divisions(id) on delete cascade,
 champion_coins bigint not null default 0 check(champion_coins>=0),champion_diamonds bigint not null default 0 check(champion_diamonds>=0),
 runner_up_coins bigint not null default 0 check(runner_up_coins>=0),runner_up_diamonds bigint not null default 0 check(runner_up_diamonds>=0),
 top_scorer_coins bigint not null default 0 check(top_scorer_coins>=0),top_scorer_diamonds bigint not null default 0 check(top_scorer_diamonds>=0),
 top_assist_coins bigint not null default 0 check(top_assist_coins>=0),top_assist_diamonds bigint not null default 0 check(top_assist_diamonds>=0),
 updated_at timestamptz not null default now()
);
alter table public.league_division_rewards enable row level security;
drop policy if exists league_division_rewards_support_read on public.league_division_rewards;
create policy league_division_rewards_support_read on public.league_division_rewards for select to authenticated using(public.footballino_is_admin());
grant select on public.league_division_rewards to authenticated;

create table if not exists public.league_reward_payouts(
 id uuid primary key default gen_random_uuid(),season_id uuid not null references public.league_seasons(id) on delete cascade,
 division_id uuid not null references public.league_divisions(id),
 award_type text not null check(award_type in ('champion','runner_up','top_scorer','top_assist')),
 recipient_id uuid not null,club_id uuid references public.clubs(id),player_id uuid references public.players(id),user_id uuid not null,
 coins bigint not null default 0,diamonds bigint not null default 0,created_at timestamptz not null default now(),
 unique(season_id,award_type,recipient_id)
);
alter table public.league_reward_payouts enable row level security;
drop policy if exists league_reward_payouts_public_read on public.league_reward_payouts;
drop policy if exists league_reward_payouts_support_read on public.league_reward_payouts;
create policy league_reward_payouts_support_read on public.league_reward_payouts for select to authenticated using(public.footballino_is_admin());
grant select on public.league_reward_payouts to authenticated;
grant all on public.league_reward_payouts to service_role;

create or replace function private.footballino_award_league_prizes(p_season_id uuid,p_division_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare r public.league_division_rewards%rowtype;v record;v_coins bigint;v_diamonds bigint;v_payout_id uuid;v_count integer:=0;
begin
 select * into r from public.league_division_rewards where division_id=p_division_id;if not found then return 0;end if;
 for v in
  select 'champion'::text award_type,e.club_id recipient_id,e.club_id,null::uuid player_id,c.owner_id user_id from public.league_entries e join public.clubs c on c.id=e.club_id where e.season_id=p_season_id and e.final_rank=1 and e.entry_status='active' and not c.is_ai_team
  union all
  select 'runner_up',e.club_id,e.club_id,null::uuid,c.owner_id from public.league_entries e join public.clubs c on c.id=e.club_id where e.season_id=p_season_id and e.final_rank=2 and e.entry_status='active' and not c.is_ai_team
  union all
  select 'top_scorer',s.player_id,s.club_id,s.player_id,c.owner_id from public.league_player_season_totals s join public.clubs c on c.id=s.club_id where s.season_id=p_season_id and not c.is_ai_team and s.goals>0 and s.goals=(select max(x.goals) from public.league_player_season_totals x where x.season_id=p_season_id)
  union all
  select 'top_assist',s.player_id,s.club_id,s.player_id,c.owner_id from public.league_player_season_totals s join public.clubs c on c.id=s.club_id where s.season_id=p_season_id and not c.is_ai_team and s.assists>0 and s.assists=(select max(x.assists) from public.league_player_season_totals x where x.season_id=p_season_id)
 loop
  v_coins:=case v.award_type when 'champion' then r.champion_coins when 'runner_up' then r.runner_up_coins when 'top_scorer' then r.top_scorer_coins else r.top_assist_coins end;
  v_diamonds:=case v.award_type when 'champion' then r.champion_diamonds when 'runner_up' then r.runner_up_diamonds when 'top_scorer' then r.top_scorer_diamonds else r.top_assist_diamonds end;
  if v_coins=0 and v_diamonds=0 then continue;end if;
  insert into public.league_reward_payouts(season_id,division_id,award_type,recipient_id,club_id,player_id,user_id,coins,diamonds)
  values(p_season_id,p_division_id,v.award_type,v.recipient_id,v.club_id,v.player_id,v.user_id,v_coins,v_diamonds)
  on conflict(season_id,award_type,recipient_id) do nothing returning id into v_payout_id;
  if v_payout_id is null then continue;end if;
  insert into public.wallets(user_id,coins,diamonds) values(v.user_id,0,0) on conflict(user_id) do nothing;
  update public.wallets set coins=coins+v_coins,diamonds=diamonds+v_diamonds,updated_at=now() where user_id=v.user_id;
  if v_coins>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v.user_id,'coins',v_coins,'جایزه لیگ فوتبالینو: '||v.award_type,v_payout_id);end if;
  if v_diamonds>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v.user_id,'diamonds',v_diamonds,'جایزه لیگ فوتبالینو: '||v.award_type,v_payout_id);end if;
  v_count:=v_count+1;
 end loop;
 return v_count;
end $$;

do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_finalize_league_pyramid(integer)'::regprocedure);
 v_def:=replace(v_def,'    update public.league_seasons set status=''completed'',completed_at=now(),champion_club_id=v_champion where id=v_s.id;',
 '    perform private.footballino_award_league_prizes(v_s.id,v_s.division_id);'||chr(10)||'    update public.league_seasons set status=''completed'',completed_at=now(),champion_club_id=v_champion where id=v_s.id;');
 if position('footballino_award_league_prizes(v_s.id,v_s.division_id)' in v_def)=0 then raise exception 'FINALIZER_REWARD_HOOK_FAILED';end if;
 execute v_def;
end $$;

create or replace function public.footballino_support_upsert_league_rewards(
 p_division_id uuid,p_champion_coins bigint,p_champion_diamonds bigint,p_runner_up_coins bigint,p_runner_up_diamonds bigint,
 p_top_scorer_coins bigint,p_top_scorer_diamonds bigint,p_top_assist_coins bigint,p_top_assist_diamonds bigint
) returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED';end if;
 insert into public.league_division_rewards(division_id,champion_coins,champion_diamonds,runner_up_coins,runner_up_diamonds,top_scorer_coins,top_scorer_diamonds,top_assist_coins,top_assist_diamonds,updated_at)
 values(p_division_id,greatest(0,p_champion_coins),greatest(0,p_champion_diamonds),greatest(0,p_runner_up_coins),greatest(0,p_runner_up_diamonds),greatest(0,p_top_scorer_coins),greatest(0,p_top_scorer_diamonds),greatest(0,p_top_assist_coins),greatest(0,p_top_assist_diamonds),now())
 on conflict(division_id) do update set champion_coins=excluded.champion_coins,champion_diamonds=excluded.champion_diamonds,runner_up_coins=excluded.runner_up_coins,runner_up_diamonds=excluded.runner_up_diamonds,top_scorer_coins=excluded.top_scorer_coins,top_scorer_diamonds=excluded.top_scorer_diamonds,top_assist_coins=excluded.top_assist_coins,top_assist_diamonds=excluded.top_assist_diamonds,updated_at=now();
 return true;
end $$;
revoke all on function public.footballino_support_upsert_league_rewards(uuid,bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint) from public,anon;
grant execute on function public.footballino_support_upsert_league_rewards(uuid,bigint,bigint,bigint,bigint,bigint,bigint,bigint,bigint) to authenticated;
