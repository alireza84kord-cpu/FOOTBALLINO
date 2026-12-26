create or replace function private.footballino_generate_league_fixtures(p_season_id uuid)
returns integer language plpgsql security definer set search_path=''
as $function$
declare
  v_season public.league_seasons%rowtype; v_div public.league_divisions%rowtype;
  v_ids uuid[]; v_seed_ids uuid[]; v_round integer; v_i integer; v_tmp uuid; v_n integer:=0;
  v_sat date; v_day integer; v_hour integer; v_minute integer; v_pos_a integer; v_pos_b integer; v_home uuid; v_away uuid;
begin
  if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
  select * into v_season from public.league_seasons where id=p_season_id for update;
  if not found then raise exception 'SEASON_NOT_FOUND'; end if;
  if v_season.status<>'scheduled' then raise exception 'SEASON_NOT_SCHEDULED'; end if;
  select * into v_div from public.league_divisions where id=v_season.division_id;
  select array_agg(club_id order by random()) into v_ids from public.league_entries where season_id=p_season_id and entry_status<>'removed';
  if coalesce(array_length(v_ids,1),0)<>10 or v_div.club_limit<>10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
  if exists(select 1 from public.league_fixtures where season_id=p_season_id) then raise exception 'FIXTURES_ALREADY_EXIST'; end if;
  v_seed_ids:=v_ids;
  v_sat:=timezone('Asia/Tehran',now())::date+((6-extract(dow from timezone('Asia/Tehran',now()))::integer+7)%7);
  if v_sat=timezone('Asia/Tehran',now())::date then v_sat:=v_sat+7; end if;
  for v_round in 1..9 loop
    v_day:=case v_round when 1 then 0 when 2 then 0 when 3 then 1 when 4 then 1 when 5 then 2 when 6 then 3 when 7 then 4 when 8 then 5 else 5 end;
    for v_i in 1..5 loop
      v_pos_a:=array_position(v_seed_ids,v_ids[v_i]);v_pos_b:=array_position(v_seed_ids,v_ids[11-v_i]);
      if mod(v_pos_a+v_pos_b,2)=0 then
        if v_pos_a<v_pos_b then v_home:=v_ids[v_i];v_away:=v_ids[11-v_i];else v_home:=v_ids[11-v_i];v_away:=v_ids[v_i];end if;
      else
        if v_pos_a>v_pos_b then v_home:=v_ids[v_i];v_away:=v_ids[11-v_i];else v_home:=v_ids[11-v_i];v_away:=v_ids[v_i];end if;
      end if;
      v_hour:=14+floor(random()*6)::integer;v_minute:=floor(random()*60)::integer;
      insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
      values(p_season_id,v_div.id,v_round,v_i,v_home,v_away,((v_sat+v_day)::timestamp+make_interval(hours=>v_hour,mins=>v_minute)) at time zone 'Asia/Tehran');
      v_n:=v_n+1;
    end loop;
    v_tmp:=v_ids[10];for v_i in reverse 10..3 loop v_ids[v_i]:=v_ids[v_i-1];end loop;v_ids[2]:=v_tmp;
  end loop;
  update public.league_seasons set status='running',starts_at=now() where id=p_season_id;
  return v_n;
end
$function$;
