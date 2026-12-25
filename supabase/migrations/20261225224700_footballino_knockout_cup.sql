create extension if not exists pgcrypto;
create table if not exists public.cup_competitions(
 id uuid primary key default gen_random_uuid(),name text not null,season_label text not null default 'فصل اول',
 status text not null default 'registration' check(status in ('registration','running','completed')),
 champion_club_id uuid references public.clubs(id),created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),completed_at timestamptz
);
create table if not exists public.cup_entries(
 id uuid primary key default gen_random_uuid(),cup_id uuid not null references public.cup_competitions(id) on delete cascade,
 club_id uuid not null references public.clubs(id),seed_no int not null,unique(cup_id,club_id),unique(cup_id,seed_no)
);
create table if not exists public.cup_fixtures(
 id uuid primary key default gen_random_uuid(),cup_id uuid not null references public.cup_competitions(id) on delete cascade,
 round_no int not null,match_no int not null,club_a_id uuid references public.clubs(id),club_b_id uuid references public.clubs(id),
 goals_a int,goals_b int,penalties_a int,penalties_b int,winner_club_id uuid references public.clubs(id),
 status text not null default 'scheduled' check(status in ('scheduled','played','bye')),
 kickoff_at timestamptz,unique(cup_id,round_no,match_no),
 check(goals_a is null or goals_a>=0),check(goals_b is null or goals_b>=0)
);
alter table public.cup_competitions enable row level security;
alter table public.cup_entries enable row level security;
alter table public.cup_fixtures enable row level security;
drop policy if exists cup_competitions_read on public.cup_competitions;
create policy cup_competitions_read on public.cup_competitions for select to authenticated using(true);
drop policy if exists cup_entries_read on public.cup_entries;
create policy cup_entries_read on public.cup_entries for select to authenticated using(true);
drop policy if exists cup_fixtures_read on public.cup_fixtures;
create policy cup_fixtures_read on public.cup_fixtures for select to authenticated using(true);
revoke all on public.cup_competitions,public.cup_entries,public.cup_fixtures from anon,authenticated;
grant select on public.cup_competitions,public.cup_entries,public.cup_fixtures to authenticated;
create or replace function public.footballino_admin_create_cup(p_name text,p_season_label text default 'فصل اول')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_cup uuid; v_n int; v_size int:=1; v_rounds int:=0; v_i int; v_j int; v_clubs uuid[]; v_round int; v_count int;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if length(trim(p_name))<3 then raise exception 'INVALID_CUP_NAME'; end if;
 select array_agg(id order by created_at,id) into v_clubs from public.clubs;
 v_n:=coalesce(array_length(v_clubs,1),0); if v_n<2 then raise exception 'NOT_ENOUGH_CLUBS'; end if;
 while v_size<v_n loop v_size:=v_size*2; end loop;
 while (1<<v_rounds)<v_size loop v_rounds:=v_rounds+1; end loop;
 insert into public.cup_competitions(name,season_label,status) values(trim(p_name),coalesce(nullif(trim(p_season_label),''),'فصل اول'),'running') returning id into v_cup;
 for v_i in 1..v_n loop insert into public.cup_entries(cup_id,club_id,seed_no) values(v_cup,v_clubs[v_i],v_i); end loop;
 for v_round in 1..v_rounds loop
  v_count:=v_size/(1<<v_round);
  for v_j in 1..v_count loop
   insert into public.cup_fixtures(cup_id,round_no,match_no) values(v_cup,v_round,v_j);
  end loop;
 end loop;
 for v_j in 1..(v_size/2) loop
  update public.cup_fixtures set club_a_id=v_clubs[2*v_j-1],club_b_id=case when 2*v_j<=v_n then v_clubs[2*v_j] end,
   status=case when 2*v_j>v_n then 'bye' else 'scheduled' end,
   winner_club_id=case when 2*v_j>v_n then v_clubs[2*v_j-1] end
  where cup_id=v_cup and round_no=1 and match_no=v_j;
  if 2*v_j>v_n then
   if v_j%2=1 then update public.cup_fixtures set club_a_id=v_clubs[2*v_j-1] where cup_id=v_cup and round_no=2 and match_no=((v_j+1)/2);
   else update public.cup_fixtures set club_b_id=v_clubs[2*v_j-1] where cup_id=v_cup and round_no=2 and match_no=(v_j/2); end if;
  end if;
 end loop;
 return v_cup;
end $$;
create or replace function public.footballino_cup_record_result(p_fixture_id uuid,p_goals_a int,p_goals_b int,p_penalties_a int default null,p_penalties_b int default null)
returns void language plpgsql security definer set search_path='' as $$
declare f public.cup_fixtures%rowtype; v_winner uuid; v_next int; v_slot int; v_next_id uuid; v_other uuid; v_remaining int;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if p_goals_a<0 or p_goals_b<0 or p_goals_a>20 or p_goals_b>20 then raise exception 'INVALID_SCORE'; end if;
 select * into f from public.cup_fixtures where id=p_fixture_id for update;
 if not found or f.status<>'scheduled' or f.club_a_id is null or f.club_b_id is null then raise exception 'FIXTURE_NOT_AVAILABLE'; end if;
 if p_goals_a=p_goals_b then
  if p_penalties_a is null or p_penalties_b is null or p_penalties_a=p_penalties_b or p_penalties_a<0 or p_penalties_b<0 then raise exception 'PENALTIES_REQUIRED'; end if;
  v_winner:=case when p_penalties_a>p_penalties_b then f.club_a_id else f.club_b_id end;
 else v_winner:=case when p_goals_a>p_goals_b then f.club_a_id else f.club_b_id end; end if;
 update public.cup_fixtures set goals_a=p_goals_a,goals_b=p_goals_b,penalties_a=p_penalties_a,penalties_b=p_penalties_b,winner_club_id=v_winner,status='played' where id=f.id;
 v_next:=f.round_no+1; v_slot:=(f.match_no+1)/2;
 select id,case when f.match_no%2=1 then club_a_id else club_b_id end into v_next_id,v_other from public.cup_fixtures where cup_id=f.cup_id and round_no=v_next and match_no=v_slot for update;
 if v_next_id is not null then
  if f.match_no%2=1 then update public.cup_fixtures set club_a_id=v_winner where id=v_next_id;
  else update public.cup_fixtures set club_b_id=v_winner where id=v_next_id; end if;
  select count(*) into v_remaining from public.cup_fixtures where cup_id=f.cup_id and round_no=v_next and match_no=v_slot and (club_a_id is null or club_b_id is null);
  if v_remaining=0 and (select club_a_id is not null and club_b_id is not null from public.cup_fixtures where id=v_next_id) then null; end if;
 else
  update public.cup_competitions set champion_club_id=v_winner,status='completed',completed_at=now() where id=f.cup_id;
 end if;
end $$;
revoke all on function public.footballino_admin_create_cup(text,text) from public,anon;
revoke all on function public.footballino_cup_record_result(uuid,int,int,int,int) from public,anon;
grant execute on function public.footballino_admin_create_cup(text,text),public.footballino_cup_record_result(uuid,int,int,int,int) to authenticated;