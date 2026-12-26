-- Automatically place every newly created active human club in the pyramid.
-- The private enrollment routine handles capacity, bottom-tier placement and expansion.
create or replace function private.footballino_auto_enroll_new_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_id is null or new.status <> 'active' or coalesce(new.is_ai_team,false) then
    return new;
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub',new.owner_id::text,true);
  perform private.footballino_join_league();
  return new;
end
$$;

revoke all on function private.footballino_auto_enroll_new_club() from public,anon,authenticated;

drop trigger if exists footballino_auto_enroll_new_club on public.clubs;
create trigger footballino_auto_enroll_new_club
after insert on public.clubs
for each row execute function private.footballino_auto_enroll_new_club();

-- Backfill active human clubs that existed before this trigger was installed.
do $$
declare
  v_club record;
begin
  for v_club in
    select c.id,c.owner_id
    from public.clubs c
    where c.owner_id is not null
      and c.status='active'
      and not coalesce(c.is_ai_team,false)
      and not exists (
        select 1
        from public.league_entries e
        join public.league_seasons s on s.id=e.season_id
        where e.club_id=c.id and s.status<>'completed'
          and e.entry_status='active'
      )
    order by c.created_at,c.id
  loop
    begin
      perform pg_catalog.set_config('request.jwt.claim.sub',v_club.owner_id::text,true);
      perform private.footballino_join_league();
    exception when others then
      raise warning 'Automatic league enrollment skipped for club %: %',v_club.id,sqlerrm;
    end;
  end loop;
  perform pg_catalog.set_config('request.jwt.claim.sub','',true);
end
$$;
