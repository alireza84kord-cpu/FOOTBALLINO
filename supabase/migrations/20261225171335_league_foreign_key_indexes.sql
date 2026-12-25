create index if not exists league_entries_owner_id_idx on public.league_entries(owner_id);
create index if not exists league_fixtures_away_club_id_idx on public.league_fixtures(away_club_id);
create index if not exists league_fixtures_division_id_idx on public.league_fixtures(division_id);
create index if not exists league_honors_division_id_idx on public.league_honors(division_id);
create index if not exists league_honors_season_id_idx on public.league_honors(season_id);
create index if not exists league_season_history_champion_club_id_idx on public.league_season_history(champion_club_id);
create index if not exists league_season_history_division_id_idx on public.league_season_history(division_id);
create index if not exists league_seasons_champion_club_id_idx on public.league_seasons(champion_club_id);