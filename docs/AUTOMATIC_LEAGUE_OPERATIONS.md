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
This automates league membership, AI roster provisioning, and fixture generation. It does **not** make the current browser-side match simulation a server-authoritative match engine. Match-result calculation, persisted event-by-event reports, and integration of the 21 external FBX motion clips remain separate engineering tasks and must be tested before being described as complete.
