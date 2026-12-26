# Automatic League Operations

The production Supabase project has the database migration `automatic_league_ai_rosters_and_inactivity` applied, followed by `league_ai_replacement_return_reactivation`.

## Runtime behavior
- League maintenance and weekly season lifecycle run every 10 minutes through `pg_cron`.
- The server match engine is called automatically every minute by `pg_cron` + `pg_net`; its private shared secret is stored in Supabase Vault. No browser session is required for official results.
- Active divisions with scheduled/running seasons are completed to their configured 10-club capacity.
- AI clubs are normal club records flagged with `clubs.is_ai_team = true`, with 22 generated player records and null human ownership.
- Human accounts are excluded from league automation when the username is `support`.
- A human league entry is withdrawn after seven days without a successful login. Future unplayed fixtures are assigned to an AI replacement.
- When that owner returns, the AI replacement remains in the old group and the human club is enrolled again from the bottom of the pyramid.
- The pyramid starts with 1, 2, 4, 8… groups by tier; normal promotion/relegation is 2 up and 4 down, except at the top and bottom.
- Each season starts Friday and runs through Thursday night. Nine rounds are scheduled across that week in Tehran time; the finalizer waits until every fixture has an official result before completing the season and creating the next one.
- A full 10-club group receives a 9-round, 45-fixture round-robin schedule.

## Current production verification
- Seven active league groups were populated to 10 active entries each.
- 68 AI clubs and 1,496 AI player records were created.
- 315 fixtures were generated (45 per group).
- A rollback-only database test exercised seven-day withdrawal, AI replacement, and returning-owner reactivation.
- The league lifecycle cron is active every 10 minutes and the server match-engine poller is active every minute.
- An end-to-end scheduled test fixture was processed by the cron engine: the official 1–2 score, goal/card events, and Persian text report were persisted; temporary test clubs and fixtures were then removed.
- A rollback-only test verified that a completed season can finalize with a withdrawn human entry replaced by an AI club.
- A rollback-only weekly-cycle test completed all seven groups, applied 2-up / 4-down movement, and prepared the next season.

## Important scope boundary
This automates league membership, AI roster provisioning, weekly promotion/relegation, and fixture generation. The server-side footballino-match-engine is called by pg_cron + pg_net every minute, waits five minutes after kickoff, and calculates the official result from both squads' player attributes, stamina, goalkeeper ratings, tactics, and home advantage. It stores a deterministic event log and Persian text report; 0-0 is possible. The competition hub also polls the engine and applies the official score to the live scoreboard. The 3D broadcast movement and individual animation decisions are still client-side and are not yet synchronized event-by-event to the server event log. The 21 external FBX motion clips are validated in the uploaded archive but are not yet in the repository or confirmed running on the 22 live player rigs.
