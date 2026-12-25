create policy "active clubs discoverable for friendlies" on public.clubs
for select to authenticated using (status='active');
create unique index if not exists friendly_matches_one_open_pair
on public.friendly_matches (least(home_club_id,away_club_id), greatest(home_club_id,away_club_id))
where status in ('pending','accepted');