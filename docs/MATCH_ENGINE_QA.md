# Footballino match engine and community QA

## Match presentation changes

- The live renderer remains a Three.js WebGL scene with 22 on-pitch player actors, two rigged team templates when available, procedural player fallback, ball, goals, nets, stadium lighting, staff and replay capture.
- Nine stadium levels are configured with individual capacities and home advantage values. The procedural crowd now has synchronized body/head/arm animation, attendance scaling, a goal-triggered cheer surge and lightweight instanced confetti.
- `window.FOOTBALLINO_3D_DIAGNOSTICS()` exposes renderer readiness, stadium state, tier, attendance, player count, rigged-player count, staff count and mocap status for browser QA.
- Goal, shot, pass, tackle, save, yellow-card and red-card match events are mapped to 3D character motion hooks.


## Follow-up verification — 2026-12-26

- The formation screen now offers 4-3-3, 4-4-2 and 3-5-2 presets plus free placement. Presets update the same player coordinates and role data used by the match engine; changes remain marked unsaved until the existing server-backed save action succeeds.
- The 3D WebGL canvas is non-interactive so touch/pointer events reach the underlying formation editor. The broadcast camera now cycles between live ball-follow, tactical wide and goal-focused views. Existing official-event replay capture remains tied to server result events.
- The main club navigation now exposes direct links to transfer market and club management sections. The transfer market, wallet, training and medical actions remain wired through the existing server-backed economy module rather than being duplicated.
- A rollback-only production database round-trip test used two existing active accounts: both resolved the same private room, the first account's message was visible to the second, and the second account's reply was visible to the first. The transaction was rolled back; no test room or message was retained. This verifies database RPC/RLS behavior, not a real-device WebSocket session.
- Production league integrity snapshot: 31 active divisions/seasons with 10 active entries each (310 active entries), 1,395 scheduled fixtures, no missing club references, no self-fixtures, no duplicate fixtures, and no scheduled fixtures missing kickoff or participants. Three Footballino cron jobs are active. All scheduled kickoffs are future-dated; earliest is 2027-01-01 14:30 UTC, so there were no overdue fixtures at the time of this check.
- Support has zero active or historical league entries in the checked production data.
- GitHub Actions static checks, Chromium runtime tests and Android APK build are running for the updated UI and camera code. Do not treat the browser/device or APK checks as passed until their workflow conclusions are successful.

## Motion capture status

The UE5 FBX runtime loader and normalized bone-name retargeter are wired into `match3d.js`. It loads the essential soccer clips sequentially to limit peak memory and can lazy-load other actions. The source path is `assets/3d/mocap/source/UE5/`.

**Important limitation:** the 21 binary FBX files from the inspected archive are not yet present in the GitHub repository. The loader deliberately remains gated until `window.FOOTBALLINO_MOCAP_ASSETS_READY = true` is set by the asset deployment configuration. Until the source files are hosted and the target GLB skeleton has been verified in Chromium/mobile, runtime mocap playback is not marked complete. The included Unreal `.uasset` retarget pose is not consumed by Three.js.

## League scheduling correction

The 10-club round-robin generator creates 9 rounds and 45 fixtures. A deterministic home/away assignment based on the shuffled draw order now ensures each club receives four or five home fixtures and four or five away fixtures. The deterministic round-robin regression test runs 100 shuffled draws and checks 45 unique pairings, five fixtures per round, no self-play and balanced 4/5 home-away counts. The production database currently has only three real clubs, so a full live 10-club fixture generation was not run against production data.

## Public club profiles

- Profile RPC returns the club's roster, active season/division/tier, standings, recent completed results, honors and approved community role badges.
- Badges shown in the public profile are `✔️ ناظر` and `✔️ خبرنگار`; they are derived from Support-managed community roles, not user-editable profile fields.
- Profile visibility still respects public/private settings, owner access and follower access.

## Support account controls

- The admin edge function validates Support's authenticated admin role before any action.
- The admin-only user list displays the registered phone number; the selected-account panel can update it.
- The database already enforces a unique constraint on `profiles.phone`. The update action checks duplicates, updates the auth user metadata and profile record, and records an audit event without logging the phone value.
- The Support console can assign/revoke senior moderator, group moderator, channel admin and journalist roles. Only Support can grant the senior-moderator role.

## Validation performed

- Production SQL profile RPC test returned the expected 22-player roster and active league tier/table payload.
- Rollback-only role test returned both `ناظر` and `خبرنگار` badges.
- Database privilege check: anonymous callers cannot execute profile or Support-role RPCs; authenticated callers can.
- Database phone unique-constraint test rejected a duplicate number.
- Rollback-only round-robin algorithm test: 45 pairings, 9 rounds, 5 matches per round, no duplicate pairings, and 4/5 home-away matches per club.
- Chromium smoke tests validate all 22 player actors, both sideline staff models, the level-1 stadium asset, crowd capacity and the 3D renderer diagnostics.
- A full 10-club production fixture test remains pending because only three real clubs currently exist.


## Match engine consistency upgrade — 2026-12-27

- Server match engine version is now `footballino-server-1.6`.
- Shot totals, shots on target, goals and goalkeeper saves are now derived from the same official event list used by the 3D replay and report. Goals count as shots and shots on target; every non-goal on-target shot emits one matching goalkeeper-save event.
- A server-side integrity assertion rejects a match result if event-derived goals, shots, on-target shots or saves do not equal the report totals.
- The match report's persisted shot and on-target values are sourced from the validated event counts, not a second independent random calculation.
- The 3D scene continues to consume server-authored event positions and event identities for its official replay. The local 2D interactive simulator is still a separate presentation/sandbox path and must not be mistaken for the authoritative league simulation.
- CI now type-checks `supabase/functions/footballino-match-engine/index.ts` with Deno in addition to the existing Edge Functions.

### Remaining verification
- Await the GitHub Actions run for the commit that includes these changes; do not mark it passed while queued/running.
- Browser replay QA must confirm every official goal, shot, save and card maps to the correct player/team and timeline.
- Real Android device QA and FBX skeleton retargeting remain separate from static/type checks.
