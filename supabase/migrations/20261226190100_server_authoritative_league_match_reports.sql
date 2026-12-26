create table if not exists public.league_match_reports(
 fixture_id uuid primary key references public.league_fixtures(id) on delete cascade,
 engine_version text not null,
 seed bigint not null,
 home_stats jsonb not null default '{}'::jsonb,
 away_stats jsonb not null default '{}'::jsonb,
 events jsonb not null default '[]'::jsonb,
 report_text text not null,
 generated_at timestamptz not null default now()
);
alter table public.league_match_reports enable row level security;
drop policy if exists league_match_reports_read_authenticated on public.league_match_reports;
create policy league_match_reports_read_authenticated on public.league_match_reports for select to authenticated using (true);
revoke insert,update,delete on public.league_match_reports from anon,authenticated;
grant select on public.league_match_reports to authenticated;