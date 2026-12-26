alter table public.club_tactics drop constraint if exists club_tactics_tactic_check;
alter table public.club_tactics add constraint club_tactics_tactic_check
check (tactic = any (array['balanced','attack','defend','press','counter']::text[]));
