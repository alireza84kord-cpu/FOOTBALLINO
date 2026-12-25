create or replace function public.footballino_admin_create_cup(p_name text,p_season_label text default 'فصل اول')
returns uuid language plpgsql security definer set search_path='' as $$
declare v_cup uuid; v_n int; v_size int:=1; v_rounds int:=0; v_i int; v_j int; v_clubs uuid[]; v_round int; v_count int;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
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
  update public.cup_fixtures set club_a_id=v_clubs[2*v_j-1],club_b_id=case when 2*v_j<=v_n then v_clubs[2*v_j] end,status=case when 2*v_j>v_n then 'bye' else 'scheduled' end,winner_club_id=case when 2*v_j>v_n then v_clubs[2*v_j-1] end where cup_id=v_cup and round_no=1 and match_no=v_j;
  if 2*v_j>v_n then
   if v_j%2=1 then update public.cup_fixtures set club_a_id=v_clubs[2*v_j-1] where cup_id=v_cup and round_no=2 and match_no=((v_j+1)/2);
   else update public.cup_fixtures set club_b_id=v_clubs[2*v_j-1] where cup_id=v_cup and round_no=2 and match_no=(v_j/2); end if;
  end if;
 end loop;
 return v_cup;
end $$;