-- Correctly advance both played winners and seeded byes through a single-elimination bracket.
-- The result writer is a trusted SECURITY DEFINER match-engine function; admin actions remain Support-only.

create or replace function public.footballino_cup_propagate_byes(
  p_cup_id uuid,
  p_round integer,
  p_match integer
)
returns void
language plpgsql
set search_path = ''
as $function$
declare
  f public.cup_fixtures%rowtype;
  v_next_id uuid;
  v_updated integer;
begin
  if current_user not in ('postgres','service_role')
     and not coalesce(public.footballino_is_admin(),false) then
    raise exception 'ADMIN_REQUIRED';
  end if;

  select * into f
  from public.cup_fixtures
  where cup_id=p_cup_id and round_no=p_round and match_no=p_match
  for update;

  if not found or f.status not in ('played','bye') or f.winner_club_id is null then
    return;
  end if;

  select id into v_next_id
  from public.cup_fixtures
  where cup_id=p_cup_id
    and round_no=f.round_no+1
    and match_no=((f.match_no+1)/2)
  for update;

  if v_next_id is null then
    update public.cup_competitions
    set champion_club_id=f.winner_club_id,
        status='completed',
        completed_at=coalesce(completed_at,now())
    where id=p_cup_id;
    return;
  end if;

  if f.match_no%2=1 then
    update public.cup_fixtures
    set club_a_id=coalesce(club_a_id,f.winner_club_id)
    where id=v_next_id and (club_a_id is null or club_a_id=f.winner_club_id);
  else
    update public.cup_fixtures
    set club_b_id=coalesce(club_b_id,f.winner_club_id)
    where id=v_next_id and (club_b_id is null or club_b_id=f.winner_club_id);
  end if;
  get diagnostics v_updated=row_count;
  if v_updated=0 then
    raise exception 'CUP_ADVANCEMENT_CONFLICT';
  end if;
end
$function$;

create or replace function public.footballino_admin_create_cup(
  p_name text,
  p_season_label text default 'فصل اول'
)
returns uuid
language plpgsql
set search_path = ''
as $function$
declare
  v_cup uuid;
  v_n integer;
  v_size integer:=1;
  v_byes integer;
  v_rounds integer:=0;
  v_round integer;
  v_j integer;
  v_a integer;
  v_b integer;
  v_i integer;
  v_count integer;
  v_clubs uuid[];
begin
  if not coalesce(public.footballino_is_admin(),false) then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if length(trim(p_name))<3 then
    raise exception 'INVALID_CUP_NAME';
  end if;

  select array_agg(id order by created_at,id)
  into v_clubs
  from public.clubs
  where status='active';

  v_n:=coalesce(array_length(v_clubs,1),0);
  if v_n<2 then raise exception 'NOT_ENOUGH_CLUBS'; end if;

  while v_size<v_n loop
    v_size:=v_size*2;
  end loop;
  v_byes:=v_size-v_n;
  while (1<<v_rounds)<v_size loop
    v_rounds:=v_rounds+1;
  end loop;

  insert into public.cup_competitions(name,season_label,status)
  values(trim(p_name),coalesce(nullif(trim(p_season_label),''),'فصل اول'),'running')
  returning id into v_cup;

  for v_i in 1..v_n loop
    insert into public.cup_entries(cup_id,club_id,seed_no)
    values(v_cup,v_clubs[v_i],v_i);
  end loop;

  for v_round in 1..v_rounds loop
    v_count:=v_size/(1<<v_round);
    for v_j in 1..v_count loop
      insert into public.cup_fixtures(cup_id,round_no,match_no)
      values(v_cup,v_round,v_j);
    end loop;
  end loop;

  -- Give the top seeds their byes; pair the remaining clubs in round one.
  for v_j in 1..(v_size/2) loop
    if v_j<=v_byes then
      update public.cup_fixtures
      set club_a_id=v_clubs[v_j],
          club_b_id=null,
          status='bye',
          winner_club_id=v_clubs[v_j]
      where cup_id=v_cup and round_no=1 and match_no=v_j;

      perform public.footballino_cup_propagate_byes(v_cup,1,v_j);
    else
      v_a:=2*v_j-v_byes-1;
      v_b:=v_a+1;
      update public.cup_fixtures
      set club_a_id=v_clubs[v_a],
          club_b_id=v_clubs[v_b],
          status='scheduled'
      where cup_id=v_cup and round_no=1 and match_no=v_j;
    end if;
  end loop;

  return v_cup;
end
$function$;

create or replace function public.footballino_cup_record_result(
  p_fixture_id uuid,
  p_goals_a integer,
  p_goals_b integer,
  p_penalties_a integer default null,
  p_penalties_b integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  f public.cup_fixtures%rowtype;
  v_winner uuid;
begin
  if auth.uid() is not null then
    raise exception 'MATCH_RESULTS_SYSTEM_ONLY';
  end if;
  if p_goals_a is null or p_goals_b is null
     or p_goals_a<0 or p_goals_b<0
     or p_goals_a>20 or p_goals_b>20 then
    raise exception 'INVALID_SCORE';
  end if;

  select * into f
  from public.cup_fixtures
  where id=p_fixture_id
  for update;

  if not found or f.status<>'scheduled'
     or f.club_a_id is null or f.club_b_id is null then
    raise exception 'FIXTURE_NOT_AVAILABLE';
  end if;

  if p_goals_a=p_goals_b then
    if p_penalties_a is null or p_penalties_b is null
       or p_penalties_a=p_penalties_b
       or p_penalties_a<0 or p_penalties_b<0 then
      raise exception 'PENALTIES_REQUIRED';
    end if;
    v_winner:=case when p_penalties_a>p_penalties_b then f.club_a_id else f.club_b_id end;
  else
    v_winner:=case when p_goals_a>p_goals_b then f.club_a_id else f.club_b_id end;
  end if;

  update public.cup_fixtures
  set goals_a=p_goals_a,
      goals_b=p_goals_b,
      penalties_a=p_penalties_a,
      penalties_b=p_penalties_b,
      winner_club_id=v_winner,
      status='played'
  where id=f.id;

  perform public.footballino_cup_propagate_byes(f.cup_id,f.round_no,f.match_no);
end
$function$;
