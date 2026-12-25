-- Allow completed groups to roll over independently. Empty or unfinished groups
-- no longer block a finished group; repeated finalization is idempotent.
do $migration$
declare
  v_def text;
  v_old text;
begin
  select pg_get_functiondef('private.footballino_finalize_league_pyramid(integer)'::regprocedure)
  into v_def;

  v_old := $old$
  if exists(
    select 1 from public.league_fixtures f
    join public.league_seasons s on s.id=f.season_id
    where s.season_no=p_season_no and f.status not in ('played','forfeit')
  ) then raise exception 'SEASON_FIXTURES_INCOMPLETE'; end if;
$old$;
  if position(v_old in v_def)=0 then raise exception 'Expected global fixture gate not found'; end if;
  v_def := replace(v_def,v_old,'');

  v_old := $old$
    if v_count <> v_div.club_limit or v_count <> 10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
    if not exists(select 1 from public.league_fixtures where season_id=v_s.id) then raise exception 'FIXTURES_NOT_GENERATED'; end if;
    if exists(select 1 from public.league_season_history where season_id=v_s.id) then raise exception 'SEASON_ALREADY_FINALIZED'; end if;
$old$;
  if position(v_old in v_def)=0 then raise exception 'Expected per-group gates not found'; end if;
  v_def := replace(v_def,$old$
    if v_count <> v_div.club_limit or v_count <> 10 then raise exception 'LEAGUE_REQUIRES_10_CLUBS'; end if;
    if not exists(select 1 from public.league_fixtures where season_id=v_s.id) then raise exception 'FIXTURES_NOT_GENERATED'; end if;
    if exists(select 1 from public.league_season_history where season_id=v_s.id) then raise exception 'SEASON_ALREADY_FINALIZED'; end if;
$old$,$new$
    if v_count <> v_div.club_limit or v_count <> 10 then continue; end if;
    if not exists(select 1 from public.league_fixtures where season_id=v_s.id) then continue; end if;
    if exists(select 1 from public.league_fixtures where season_id=v_s.id and status not in ('played','forfeit')) then continue; end if;
    if exists(select 1 from public.league_season_history where season_id=v_s.id) then continue; end if;
$new$);

  v_old := $old$
    join public.league_divisions d on d.id=e.division_id
    where s.season_no=p_season_no and e.entry_status='active'
$old$;
  if position(v_old in v_def)=0 then raise exception 'Expected rollover source query not found'; end if;
  v_def := replace(v_def,v_old,$new$
    join public.league_divisions d on d.id=e.division_id
    join public.league_season_history h on h.season_id=s.id
    where s.season_no=p_season_no and e.entry_status='active'
$new$);

  v_old := $old$
    if exists(select 1 from public.league_entries where season_id=v_next and club_id=v_s.club_id) then
      raise exception 'CLUB_ALREADY_MOVED_THIS_SEASON';
    end if;
$old$;
  if position(v_old in v_def)=0 then raise exception 'Expected duplicate rollover guard not found'; end if;
  v_def := replace(v_def,v_old,$new$
    if exists(
      select 1 from public.league_entries e
      join public.league_seasons s on s.id=e.season_id
      where e.club_id=v_s.club_id and s.season_no=p_season_no+1
    ) then
      continue;
    end if;
$new$);

  execute v_def;
end
$migration$;

-- New clubs enter only at the lowest active tier. When that tier is full or
-- running, the next tier is created with twice as many ten-club groups.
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
  v_bottom public.league_divisions%rowtype;
  v_count integer;
  v_group_count integer;
  v_new_tier integer;
  v_new_season integer;
  v_i integer;
  v_base_name text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;

  select * into v_club from public.clubs
  where owner_id=v_uid and status='active' for update;
  if not found then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;

  perform pg_catalog.pg_advisory_xact_lock(7260212601);

  if exists (
    select 1 from public.league_entries e
    join public.league_seasons s on s.id=e.season_id
    where e.club_id=v_club.id and s.status<>'completed'
  ) then raise exception 'CLUB_ALREADY_IN_LEAGUE'; end if;

  select * into v_bottom
  from public.league_divisions
  where is_active
  order by tier desc,name
  limit 1;
  if not found then raise exception 'NO_ACTIVE_DIVISIONS'; end if;

  for v_div in
    select * from public.league_divisions
    where is_active and tier=v_bottom.tier
    order by name
  loop
    perform 1 from public.league_divisions where id=v_div.id for update;
    select * into v_season
    from public.league_seasons
    where division_id=v_div.id and status='scheduled'
    order by season_no desc
    limit 1
    for update;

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

  select count(*) into v_group_count
  from public.league_divisions
  where is_active and tier=v_bottom.tier;
  if coalesce(v_group_count,0)<1 then raise exception 'NO_ACTIVE_DIVISIONS'; end if;

  v_new_tier := v_bottom.tier+1;
  select coalesce(max(season_no),1) into v_new_season
  from public.league_seasons s
  join public.league_divisions d on d.id=s.division_id
  where d.is_active and d.tier=v_bottom.tier;

  v_base_name := 'لیگ دسته ' || (v_new_tier-1)::text;
  for v_i in 1..(v_group_count*2) loop
    insert into public.league_divisions(name,tier,club_limit,promotion_slots,relegation_slots,is_active)
    values(v_base_name || ' - گروه ' || lpad(v_i::text,2,'0'),v_new_tier,10,2,0,true)
    on conflict (tier,name) do update set
      club_limit=excluded.club_limit,
      promotion_slots=excluded.promotion_slots,
      relegation_slots=excluded.relegation_slots,
      is_active=true;
  end loop;

  insert into public.league_seasons(division_id,season_no,status)
  select id,v_new_season,'scheduled'
  from public.league_divisions
  where is_active and tier=v_new_tier
  on conflict (division_id,season_no) do nothing;

  select * into v_div from public.league_divisions
  where is_active and tier=v_new_tier
  order by name limit 1 for update;

  select * into v_season from public.league_seasons
  where division_id=v_div.id and season_no=v_new_season for update;

  insert into public.league_entries(season_id,division_id,club_id,owner_id)
  values(v_season.id,v_div.id,v_club.id,v_uid);

  return jsonb_build_object('ok',true,'division_id',v_div.id,
    'division_name',v_div.name,'tier',v_div.tier,'season_id',v_season.id,
    'expanded_pyramid',true,'new_groups',v_group_count*2);
end
$function$;
