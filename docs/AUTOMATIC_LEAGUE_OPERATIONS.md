# Automatic League Operations

The production Supabase project has the database migration `automatic_league_ai_rosters_and_inactivity` applied, followed by `league_ai_replacement_return_reactivation`.

## Runtime behavior
- League maintenance runs every 10 minutes through `pg_cron`.
- Active divisions with scheduled/running seasons are completed to their configured 10-club capacity.
- AI clubs are normal club records flagged with `clubs.is_ai_team = true`, with 22 generated player records and null human ownership.
- Human accounts are excluded from league automation when the username is `support`.
- A human league entry is withdrawn after seven days without a successful login. Future unplayed fixtures are assigned to an AI replacement.
- When that owner logs in again within the active competition lifecycle, the withdrawn entry is reactivated and future scheduled fixtures are reassigned from its AI replacement.
- A full 10-club group receives a 9-round, 45-fixture round-robin schedule. Kickoff dates are generated in Tehran time.

## Current production verification
- Seven active league groups were populated to 10 active entries each.
- 68 AI clubs and 1,496 AI player records were created.
- 315 fixtures were generated (45 per group).
- A rollback-only database test exercised seven-day withdrawal, AI replacement, and returning-owner reactivation.
- The scheduled maintenance job is active at a 10-minute interval.

## Important scope boundary
This automates league membership, AI roster provisioning, and fixture generation. A server-side match engine is now deployed as `footballino-match-engine`: the authenticated competition hub polls the engine; it waits for the five-minute presentation window after kickoff, then processes due fixtures using both squads' player attributes, stamina, goalkeeper ratings, tactics, and home advantage, writes the official score and a persisted text/event report, and pushes the official score back into the match scoreboard. The engine is deterministic per fixture and can produce 0-0 results. The 3D broadcast animation is still a separate client-side presentation layer and has not yet been synchronized event-by-event to the server report. The 21 external FBX motion clips are also not yet in the repository or confirmed running on the 22 live player rigs.
