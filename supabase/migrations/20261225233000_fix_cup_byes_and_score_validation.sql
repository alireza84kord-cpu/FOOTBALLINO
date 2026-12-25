create or replace function public.footballino_admin_create_cup(p_name text,p_season_label text default 'فصل اول')
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_cup uuid; v_n int; v_size int:=1; v_rounds int:=0; v_i int; v_j int; v_clubs uuid[]; v_round int; v_count int; v_team uuid;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if p_name is null or length(trim(p_name))<3 then raise exception 'INVALID_CUP_NAME'; end if;
 select array_agg(id order by created_at,id) into v_clubs from public.clubs where status='active';
 v_n:=coalesce(array_length(v_clubs,1),0);
 if v_n<2 then raise exception 'NOT_ENOUGH_ACTIVE_CLUBS'; end if;
 while v_size<v_n loop v_size:=v_size*2; end loop;
 while (1<<v_rounds)<v_size loop v_rounds:=v_rounds+1; end loop;
 insert into public.cup_competitions(name,season_label,status,created_by)
 values(trim(p_name),coalesce(nullif(trim(p_season_label),''),'فصل اول'),'running',auth.uid()) returning id into v_cup;
 for v_i in 1..v_n loop insert into public.cup_entries(cup_id,club_id,seed_no) values(v_cup,v_clubs[v_i],v_i); end loop;
 for v_round in 1..v_rounds loop
  v_count:=v_size/(1<<v_round);
  for v_j in 1..v_count loop insert into public.cup_fixtures(cup_id,round_no,match_no) values(v_cup,v_round,v_j); end loop;
 end loop;
 for v_j in 1..(v_size/2) loop
  if (2*v_j-1)<=v_n then
   v_team:=v_clubs[2*v_j-1];
   if 2*v_j<=v_n then
    update public.cup_fixtures set club_a_id=v_team,club_b_id=v_clubs[2*v_j],status='scheduled'
     where cup_id=v_cup and round_no=1 and match_no=v_j;
   else
    update public.cup_fixtures set club_a_id=v_team,status='bye',winner_club_id=v_team
     where cup_id=v_cup and round_no=1 and match_no=v_j;
    if v_j%2=1 then
     update public.cup_fixtures set club_a_id=v_team where cup_id=v_cup and round_no=2 and match_no=((v_j+1)/2);
    else
     update public.cup_fixtures set club_b_id=v_team where cup_id=v_cup and round_no=2 and match_no=(v_j/2);
    end if;
   end if;
  end if;
 end loop;
 return v_cup;
end $$;

create or replace function public.footballino_cup_record_result(p_fixture_id uuid,p_goals_a int,p_goals_b int,p_penalties_a int default null,p_penalties_b int default null)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare f public.cup_fixtures%rowtype; v_winner uuid; v_next int; v_slot int; v_next_id uuid; v_next_a uuid; v_next_b uuid;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if p_goals_a is null or p_goals_b is null or p_goals_a<0 or p_goals_b<0 or p_goals_a>20 or p_goals_b>20 then raise exception 'INVALID_SCORE'; end if;
 select * into f from public.cup_fixtures where id=p_fixture_id for update;
 if not found or f.status<>'scheduled' or f.club_a_id is null or f.club_b_id is null then raise exception 'FIXTURE_NOT_AVAILABLE'; end if;
 if p_goals_a=p_goals_b then
  if p_penalties_a is null or p_penalties_b is null or p_penalties_a=p_penalties_b or p_penalties_a<0 or p_penalties_b<0 then raise exception 'PENALTIES_REQUIRED'; end if;
  v_winner:=case when p_penalties_a>p_penalties_b then f.club_a_id else f.club_b_id end;
 else
  if p_penalties_a is not null or p_penalties_b is not null then raise exception 'PENALTIES_NOT_ALLOWED'; end if;
  v_winner:=case when p_goals_a>p_goals_b then f.club_a_id else f.club_b_id end;
 end if;
 update public.cup_fixtures set goals_a=p_goals_a,goals_b=p_goals_b,penalties_a=p_penalties_a,penalties_b=p_penalties_b,winner_club_id=v_winner,status='played' where id=f.id;
 v_next:=f.round_no+1; v_slot:=(f.match_no+1)/2;
 select id,club_a_id,club_b_id into v_next_id,v_next_a,v_next_b from public.cup_fixtures
 where cup_id=f.cup_id and round_no=v_next and match_no=v_slot for update;
 if v_next_id is not null then
  if f.match_no%2=1 then v_next_a:=v_winner; else v_next_b:=v_winner; end if;
  update public.cup_fixtures set club_a_id=v_next_a,club_b_id=v_next_b where id=v_next_id;
  if v_next_a is not null and v_next_b is not null then
   update public.cup_fixtures set status='scheduled' where id=v_next_id and status='bye';
  end if;
 else
  update public.cup_competitions set champion_club_id=v_winner,status='completed',completed_at=now() where id=f.cup_id;
 end if;
end $$;
revoke all on function public.footballino_admin_create_cup(text,text) from public,anon;
revoke all on function public.footballino_cup_record_result(uuid,int,int,int,int) from public,anon;
grant execute on function public.footballino_admin_create_cup(text,text),public.footballino_cup_record_result(uuid,int,int,int,int) to authenticated;