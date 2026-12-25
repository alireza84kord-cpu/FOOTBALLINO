-- Serialize concurrent signups into a league group and prioritize the oldest open season.
create or replace function private.footballino_join_league()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_club public.clubs%rowtype;
  v_div public.league_divisions%rowtype;
  v_season public.league_seasons%rowtype;
  v_count integer;
  v_bottom public.league_divisions%rowtype;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_club from public.clubs
  where owner_id=v_uid and status='active' for update;
  if not found then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;

  if exists (
    select 1 from public.league_entries e
    join public.league_seasons s on s.id=e.season_id
    where e.club_id=v_club.id and s.status<>'completed'
  ) then raise exception 'CLUB_ALREADY_IN_LEAGUE'; end if;

  for v_div in
    select d.* from public.league_divisions d
    where d.is_active
    order by coalesce((
      select min(s.season_no) from public.league_seasons s
      where s.division_id=d.id and s.status='scheduled'
    ),2147483647), d.tier desc, d.name
  loop
    perform 1 from public.league_divisions where id=v_div.id for update;
    select * into v_season from public.league_seasons
    where division_id=v_div.id and status='scheduled'
    order by season_no desc limit 1 for update;

    if found then
      select count(*) into v_count from public.league_entries
      where season_id=v_season.id and entry_status='active';
      if v_count < v_div.club_limit then
        insert into public.league_entries(season_id,division_id,club_id,owner_id)
        values(v_season.id,v_div.id,v_club.id,v_uid);
        return jsonb_build_object('ok',true,'division_id',v_div.id,
          'division_name',v_div.name,'tier',v_div.tier,'season_id',v_season.id);
      end if;
    end if;
  end loop;

  select * into v_bottom from public.league_divisions
  where is_active order by tier desc,name limit 1;
  if not found then raise exception 'NO_ACTIVE_DIVISIONS'; end if;
  perform 1 from public.league_divisions where id=v_bottom.id for update;

  insert into public.league_seasons(division_id,season_no,status)
  values(v_bottom.id,
    coalesce((select max(season_no)+1 from public.league_seasons where division_id=v_bottom.id),1),
    'scheduled')
  on conflict(division_id,season_no) do nothing;

  select * into v_season from public.league_seasons
  where division_id=v_bottom.id order by season_no desc limit 1 for update;
  select count(*) into v_count from public.league_entries
  where season_id=v_season.id and entry_status='active';
  if v_count >= v_bottom.club_limit then raise exception 'NO_LEAGUE_CAPACITY'; end if;

  insert into public.league_entries(season_id,division_id,club_id,owner_id)
  values(v_season.id,v_bottom.id,v_club.id,v_uid);
  return jsonb_build_object('ok',true,'division_id',v_bottom.id,
    'division_name',v_bottom.name,'tier',v_bottom.tier,'season_id',v_season.id);
end
$function$;
