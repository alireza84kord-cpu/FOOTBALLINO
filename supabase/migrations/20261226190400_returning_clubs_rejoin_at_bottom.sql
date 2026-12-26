do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_maintain_leagues()'::regprocedure);
 v_def:=replace(v_def,
  ' for v_return in
  select m.* from public.league_ai_replacements m
  join public.clubs c on c.id=m.human_club_id
  join public.profiles p on p.user_id=c.owner_id
  left join auth.users u on u.id=c.owner_id
  where m.returned_at is null and p.username<>''support''
   and coalesce(p.last_login,u.last_sign_in_at,p.created_at)>=now()-interval ''7 days''
  order by m.created_at
 loop
  update public.league_entries set entry_status=''active''
   where season_id=v_return.season_id and club_id=v_return.human_club_id;
  update public.league_fixtures set home_club_id=v_return.human_club_id
   where season_id=v_return.season_id and home_club_id=v_return.ai_club_id and status=''scheduled'';
  update public.league_fixtures set away_club_id=v_return.human_club_id
   where season_id=v_return.season_id and away_club_id=v_return.ai_club_id and status=''scheduled'';
  update public.league_entries set entry_status=case
    when exists(select 1 from public.league_fixtures f where f.season_id=v_return.season_id
      and f.status in (''played'',''forfeit'') and (f.home_club_id=v_return.ai_club_id or f.away_club_id=v_return.ai_club_id))
    then ''withdrawn'' else ''removed'' end
   where season_id=v_return.season_id and club_id=v_return.ai_club_id;
  update public.league_ai_replacements set returned_at=now() where id=v_return.id;
 end loop;',
  ' for v_return in
  select m.* from public.league_ai_replacements m
  join public.clubs c on c.id=m.human_club_id
  join public.profiles p on p.user_id=c.owner_id
  left join auth.users u on u.id=c.owner_id
  where m.returned_at is null and p.username<>''support''
   and coalesce(p.last_login,u.last_sign_in_at,p.created_at)>=now()-interval ''7 days''
  order by m.created_at
 loop
  -- Keep the AI replacement in the old group; the returning club re-enters at the bottom of the pyramid.
  update public.league_ai_replacements set returned_at=now() where id=v_return.id;
 end loop;');
 if position('returning club re-enters at the bottom' in v_def)=0 then
  raise exception 'RETURN_TO_BOTTOM_PATCH_FAILED';
 end if;
 execute v_def;
end $$;