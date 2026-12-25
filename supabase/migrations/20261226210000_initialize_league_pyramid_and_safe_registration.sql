-- Initialize the first 1-2-4 league pyramid and make registration safe.
-- Every group contains ten clubs. From each ordinary group two clubs are
-- promoted and four are relegated; the top and bottom levels are exceptions.

update public.league_divisions
set promotion_slots = 0, relegation_slots = 4, is_active = true
where tier = 1 and name = 'لیگ برتر';

insert into public.league_divisions(name,tier,club_limit,promotion_slots,relegation_slots,is_active)
values
 ('لیگ دسته یک - گروه الف',2,10,2,4,true),
 ('لیگ دسته یک - گروه ب',2,10,2,4,true),
 ('لیگ دسته دو - گروه الف',3,10,2,0,true),
 ('لیگ دسته دو - گروه ب',3,10,2,0,true),
 ('لیگ دسته دو - گروه ج',3,10,2,0,true),
 ('لیگ دسته دو - گروه د',3,10,2,0,true)
on conflict (tier,name) do update set
 club_limit=excluded.club_limit,
 promotion_slots=excluded.promotion_slots,
 relegation_slots=excluded.relegation_slots,
 is_active=excluded.is_active;

insert into public.league_seasons(division_id,season_no,status)
select id,1,'scheduled'
from public.league_divisions
where is_active and tier between 1 and 3
on conflict (division_id,season_no) do nothing;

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

  select * into v_club
  from public.clubs
  where owner_id=v_uid and status='active'
  for update;
  if not found then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;

  if exists (
    select 1 from public.league_entries e
    join public.league_seasons s on s.id=e.season_id
    where e.club_id=v_club.id and s.status<>'completed'
  ) then
    raise exception 'CLUB_ALREADY_IN_LEAGUE';
  end if;

  -- Fill the lowest tier first, preferring already-open scheduled groups.
  for v_div in
    select * from public.league_divisions
    where is_active
    order by tier desc, name
  loop
    select * into v_season
    from public.league_seasons
    where division_id=v_div.id and status='scheduled'
    order by season_no desc
    limit 1;

    if found then
      select count(*) into v_count
      from public.league_entries
      where season_id=v_season.id and entry_status='active';

      if v_count < v_div.club_limit then
        insert into public.league_entries(season_id,division_id,club_id,owner_id)
        values(v_season.id,v_div.id,v_club.id,v_uid);
        return jsonb_build_object(
          'ok',true,'division_id',v_div.id,'division_name',v_div.name,
          'tier',v_div.tier,'season_id',v_season.id
        );
      end if;
    end if;
  end loop;

  -- If every open group is full or already running, queue new clubs in a
  -- fresh season of the bottom tier instead of corrupting an active fixture list.
  select * into v_bottom
  from public.league_divisions
  where is_active
  order by tier desc, name
  limit 1;
  if not found then raise exception 'NO_ACTIVE_DIVISIONS'; end if;

  insert into public.league_seasons(division_id,season_no,status)
  values (
    v_bottom.id,
    coalesce((select max(season_no)+1 from public.league_seasons where division_id=v_bottom.id),1),
    'scheduled'
  )
  on conflict (division_id,season_no) do nothing;

  select * into v_season
  from public.league_seasons
  where division_id=v_bottom.id
  order by season_no desc
  limit 1;

  select count(*) into v_count
  from public.league_entries
  where season_id=v_season.id and entry_status='active';
  if v_count >= v_bottom.club_limit then
    raise exception 'NO_LEAGUE_CAPACITY';
  end if;

  insert into public.league_entries(season_id,division_id,club_id,owner_id)
  values(v_season.id,v_bottom.id,v_club.id,v_uid);

  return jsonb_build_object(
    'ok',true,'division_id',v_bottom.id,'division_name',v_bottom.name,
    'tier',v_bottom.tier,'season_id',v_season.id
  );
end
$function$;
