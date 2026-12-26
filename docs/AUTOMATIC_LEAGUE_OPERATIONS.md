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
- The scheduled maintenance job is active at a 10-minute interval.

## Important scope boundary
This automates league membership, AI roster provisioning, and fixture generation. A server-side match engine is now deployed as `footballino-match-engine`: when an authenticated user opens the competition hub, it processes due fixtures using both squads' player attributes, stamina, goalkeeper ratings, tactics, and home advantage, then writes the official score and a persisted text/event report. The engine is deterministic per fixture and can produce 0-0 results. The 3D broadcast animation is still a separate client-side presentation layer and has not yet been synchronized event-by-event to the server report. The 21 external FBX motion clips are also not yet in the repository or confirmed running on the 22 live player rigs.
