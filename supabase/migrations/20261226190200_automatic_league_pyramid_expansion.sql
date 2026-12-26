do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_maintain_leagues()'::regprocedure);
 v_def:=replace(v_def,
  'v_created integer:=0;v_withdrawn integer:=0;v_fixtures integer:=0;v_count integer;v_slot integer;',
  'v_created integer:=0;v_withdrawn integer:=0;v_fixtures integer:=0;v_count integer;v_slot integer;v_group_count integer;v_new_tier integer;v_new_season integer;v_bottom_tier integer;v_base_name text;');
 v_def:=replace(v_def,
  'if v_target.season_id is not null then
   insert into public.league_entries(season_id,division_id,club_id,owner_id)
   values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id)
   on conflict(season_id,club_id) do update set entry_status=''active'',owner_id=excluded.owner_id;
  end if;',
  'if v_target.season_id is not null then
   insert into public.league_entries(season_id,division_id,club_id,owner_id)
   values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id)
   on conflict(season_id,club_id) do update set entry_status=''active'',owner_id=excluded.owner_id;
  else
   select max(tier) into v_bottom_tier from public.league_divisions where is_active;
   if v_bottom_tier is null then raise exception ''NO_ACTIVE_DIVISIONS''; end if;
   select count(*) into v_group_count from public.league_divisions where is_active and tier=v_bottom_tier;
   select coalesce(max(s.season_no),1) into v_new_season from public.league_seasons s
    join public.league_divisions d on d.id=s.division_id where d.is_active and d.tier=v_bottom_tier;
   v_new_tier:=v_bottom_tier+1;
   v_base_name:=''لیگ دسته ''||(v_new_tier-1)::text;
   for v_i in 1..greatest(1,v_group_count*2) loop
    insert into public.league_divisions(name,tier,club_limit,promotion_slots,relegation_slots,is_active)
    values(v_base_name||'' - گروه ''||lpad(v_i::text,2,''0''),v_new_tier,10,2,0,true)
    on conflict(tier,name) do update set club_limit=excluded.club_limit,promotion_slots=excluded.promotion_slots,relegation_slots=excluded.relegation_slots,is_active=true;
   end loop;
   insert into public.league_seasons(division_id,season_no,status)
    select id,v_new_season,''scheduled'' from public.league_divisions where is_active and tier=v_new_tier
    on conflict(division_id,season_no) do nothing;
   select s.id as season_id,d.id as division_id into v_target
    from public.league_seasons s join public.league_divisions d on d.id=s.division_id
    where d.is_active and d.tier=v_new_tier and s.season_no=v_new_season
    order by d.name limit 1;
   insert into public.league_entries(season_id,division_id,club_id,owner_id)
    values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id);
  end if;');
 if position('v_new_tier' in v_def)=0 or position('greatest(1,v_group_count*2)' in v_def)=0 then
  raise exception 'AUTO_EXPANSION_PATCH_FAILED';
 end if;
 execute v_def;
end $$;