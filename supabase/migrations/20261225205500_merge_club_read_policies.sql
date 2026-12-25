drop policy if exists clubs_read_owner on public.clubs;
drop policy if exists clubs_read_league_participants on public.clubs;
create policy clubs_read_owner_or_league on public.clubs for select to authenticated using (
 owner_id=(select auth.uid())
 or exists(select 1 from public.league_entries e where e.club_id=clubs.id)
);