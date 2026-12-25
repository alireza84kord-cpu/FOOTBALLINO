create or replace function public.footballino_cup_propagate_byes(p_cup_id uuid,p_round int,p_match int)
returns void language plpgsql security invoker set search_path=public as $$
declare v_round int:=p_round; v_match int:=p_match; f public.cup_fixtures%rowtype; v_winner uuid; v_next_id uuid; v_missing_feeder public.cup_fixtures%rowtype;
begin
 if not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 loop
  select * into f from public.cup_fixtures where cup_id=p_cup_id and round_no=v_round and match_no=v_match for update;
  if not found then return; end if;
  if f.status='bye' then v_winner:=f.winner_club_id;
  elsif f.status='scheduled' and ((f.club_a_id is null) <> (f.club_b_id is null)) then
   if v_round>1 then
    select * into v_missing_feeder from public.cup_fixtures
     where cup_id=p_cup_id and round_no=v_round-1
       and match_no=case when f.club_a_id is null then v_match*2-1 else v_match*2 end;
    if not found or v_missing_feeder.status<>'bye' then return; end if;
   end if;
   v_winner:=coalesce(f.club_a_id,f.club_b_id);
   update public.cup_fixtures set status='bye',winner_club_id=v_winner where id=f.id;
  else return;
  end if;
  if v_winner is null then return; end if;
  select id into v_next_id from public.cup_fixtures where cup_id=p_cup_id and round_no=v_round+1 and match_no=((v_match+1)/2) for update;
  if v_next_id is null then
   update public.cup_competitions set champion_club_id=v_winner,status='completed',completed_at=now() where id=p_cup_id;
   return;
  end if;
  if v_match%2=1 then update public.cup_fixtures set club_a_id=v_winner where id=v_next_id and club_a_id is null;
  else update public.cup_fixtures set club_b_id=v_winner where id=v_next_id and club_b_id is null; end if;
  v_round:=v_round+1; v_match:=(v_match+1)/2;
 end loop;
end $$;
create or replace function public.footballino_admin_create_cup(p_name text,p_season_label text default 'فصل اول')
returns uuid language plpgsql security invoker set search_path=public as $$
declare v_cup uuid; v_n int; v_size int:=1; v_rounds int:=0; v_i int; v_j int; v_clubs uuid[]; v_round int; v_count int;
begin
 if not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if length(trim(p_name))<3 then raise exception 'INVALID_CUP_NAME'; end if;
 select array_agg(id order by created_at,id) into v_clubs from public.clubs where status='active';
 v_n:=coalesce(array_length(v_clubs,1),0); if v_n<2 then raise exception 'NOT_ENOUGH_CLUBS'; end if;
 while v_size<v_n loop v_size:=v_size*2; end loop;
 while (1<<v_rounds)<v_size loop v_rounds:=v_rounds+1; end loop;
 insert into public.cup_competitions(name,season_label,status) values(trim(p_name),coalesce(nullif(trim(p_season_label),''),'فصل اول'),'running') returning id into v_cup;
 for v_i in 1..v_n loop insert into public.cup_entries(cup_id,club_id,seed_no) values(v_cup,v_clubs[v_i],v_i); end loop;
 for v_round in 1..v_rounds loop
  v_count:=v_size/(1<<v_round);
  for v_j in 1..v_count loop insert into public.cup_fixtures(cup_id,round_no,match_no) values(v_cup,v_round,v_j); end loop;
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
returns void language plpgsql security invoker set search_path=public as $$
declare f public.cup_fixtures%rowtype; v_winner uuid;
begin
 if not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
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
end $$;