-- When a new real club joins a full pyramid, replace an unused AI slot before expanding the pyramid.
do $$
declare
  v_def text;
begin
  v_def:=pg_get_functiondef('private.footballino_maintain_leagues()'::regprocedure);
  v_def:=replace(v_def,
    'v_created integer:=0;v_withdrawn integer:=0;v_fixtures integer:=0;v_count integer;v_slot integer;v_group_count integer;v_new_tier integer;v_new_season integer;v_bottom_tier integer;v_base_name text;',
    'v_created integer:=0;v_withdrawn integer:=0;v_fixtures integer:=0;v_count integer;v_slot integer;v_group_count integer;v_new_tier integer;v_new_season integer;v_bottom_tier integer;v_base_name text;v_ai record;v_replaced integer:=0;');

  v_def:=replace(v_def,
    '  else
   select max(tier) into v_bottom_tier from public.league_divisions where is_active;',
    '  else
   -- Prefer a safe AI slot in the deepest scheduled division. Never replace an AI team after its season has recorded a result.
   select e.id as entry_id,e.season_id,e.club_id as ai_club_id
    into v_ai
    from public.league_entries e
    join public.league_seasons s on s.id=e.season_id
    join public.league_divisions d on d.id=s.division_id
    join public.clubs ai on ai.id=e.club_id and ai.is_ai_team
    where e.entry_status=''active'' and s.status=''scheduled'' and d.is_active
     and not exists(select 1 from public.league_fixtures f where f.season_id=s.id and f.status in (''played'',''forfeit''))
    order by d.tier desc,d.name,s.season_no,e.created_at
    limit 1 for update of e,s;
   if v_ai.entry_id is not null then
    update public.league_fixtures set home_club_id=v_club.id
     where season_id=v_ai.season_id and home_club_id=v_ai.ai_club_id and status=''scheduled'';
    update public.league_fixtures set away_club_id=v_club.id
     where season_id=v_ai.season_id and away_club_id=v_ai.ai_club_id and status=''scheduled'';
    update public.league_entries set entry_status=''removed'' where id=v_ai.entry_id;
    insert into public.league_entries(season_id,division_id,club_id,owner_id,entry_status)
     select v_ai.season_id,s.division_id,v_club.id,v_club.owner_id,''active''
     from public.league_seasons s where s.id=v_ai.season_id
     on conflict(season_id,club_id) do update set entry_status=''active'',owner_id=excluded.owner_id;
    update public.clubs set status=''suspended'' where id=v_ai.ai_club_id and is_ai_team;
    v_replaced:=v_replaced+1;
   else
   select max(tier) into v_bottom_tier from public.league_divisions where is_active;');

  v_def:=replace(v_def,
    '   insert into public.league_entries(season_id,division_id,club_id,owner_id)
    values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id);
  end if;',
    '   insert into public.league_entries(season_id,division_id,club_id,owner_id)
    values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id);
   end if;
  end if;');

  v_def:=replace(v_def,
    '''fixtures_created'',v_fixtures)',
    '''fixtures_created'',v_fixtures,''ai_slots_replaced'',v_replaced)');

  if position('v_ai record' in v_def)=0
    or position('ai_slots_replaced' in v_def)=0
    or position('status=''suspended''' in v_def)=0
    or position('not exists(select 1 from public.league_fixtures f where f.season_id=s.id and f.status in (''played'',''forfeit''))' in v_def)=0 then
    raise exception 'PROGRESSIVE_AI_REPLACEMENT_PATCH_FAILED';
  end if;
  execute v_def;
end $$;

select private.footballino_maintain_leagues();
