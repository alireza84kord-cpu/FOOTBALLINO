# Footballino Bug Audit — 2026-12-25 (asset integration pass)

## Work performed
- Audited the match renderer, 2D match engine, HTML wiring, smoke tests and GitHub Actions.
- Fixed the previously missing crowd palette runtime reference.
- Added an independent away-player asset configuration so the away team no longer silently loads the same home GLB URL.
- Added safe scene teardown, hidden-tab RAF cancellation/resume, WebGL disposal, texture/material/geometry cleanup, and cleanup of GLB assets that finish loading after the scene has exited.
- Reduced Android GPU load: mobile shadow maps are disabled, mobile shadow resolution is lowered, grass instance count reduced, and texture anisotropy capped.
- Added crowd reaction intensity during goal events.
- Added a headless Chromium test and diagnostic console-error output to CI.
- Downloaded and committed three CC0 fictional player GLBs from ArjunD717/Web-Based-Football-Game: high-detail, match LOD and low LOD under `assets/3d/players/`. The match LOD is the default local home-team player.
- Added asset provenance and license notes in `assets/3d/THIRD_PARTY_ASSETS.md`.

## Important character limitations
The imported character is rigged (53 bones) and has 15 embedded animation clips. Its source documentation explicitly says those clips are baked from a procedural pose model, not captured by a motion-capture performer. It is a useful animated fictional prototype character, not a photoreal scan or genuine mocap. The match renderer now configures separate local GLB URLs for home and away players. The assets are rigged prototype characters with baked animation clips; team-specific kit variation and full retargeting remain incomplete. Each rigged instance now receives small deterministic physique proportions, while the procedural fallback varies skin, hair and face details.

## Stadium download status
The current local stadium GLB remains the Mint CC0 stadium blockout. The Innerscene CC0 11 MB stadium is a possible future replacement; it is not counted as installed until its GLB is downloaded, validated, integrated and checked for scale/orientation.

## Test status
- Static source checks passed on the earlier CI commit, including JavaScript syntax and DOM wiring.
- Chromium testing exposed a real initialization-order bug: crowd telemetry referenced `homeStadium` before its declaration. The renderer now uses the already initialized `crowdCapacity` value. The subsequent Chromium run `51756155942` passed both jobs, including 3D scene boot. A newer expanded economy/admin browser suite is being run separately.
- No physical Android device is connected. Real-device FPS, memory, thermal, orientation, pause/resume and WebGL testing remain outstanding.

## Remaining work
1. Verify and commit the stadium GLB, inspect scale/orientation/field aperture and optimize the model.
2. Download the genuine 21-clip soccer mocap pack from Anderson Rohr's Gumroad checkout; the pack is free at $0+, 60 fps FBX and commercially usable, but its source prohibits redistributing it as a standalone pack. It is not yet integrated.
3. Retarget genuine mocap clips to the MakeHuman 53-bone player rig; validate run, dribble, pass, shot, tackle/defending, throw-in, keeper saves, cards and celebrations.
4. Add a distinct away-team player and goalkeeper model, team-specific kit material instances, varied body proportions/heads/hair and face variation.
5. Build locally bundled photoreal crowd, grass/PBR ground, stadium interior/roof/LED/lighting, crowd event/audio reactions, and optimize LOD/instancing.
6. Fix all Chromium runtime errors and test actual gameplay events/replay/resizing/background transitions.
7. Test on a mid-range and a low-end Android device; profile FPS, memory, load time and thermal behavior.

## Product scope note
Transfer, medical, stadium-management and training panels remain presentation-only; club data is not connected to accounts or a backend. The current match simulation remains a prototype, not a complete commercial football simulation.


## Latest character variation change
- Added deterministic per-instance body proportion variation to rigged player clones. This is a lightweight variation pass, not 22 independently authored photoreal player scans.
- Procedural fallback continues to provide varied skin tones, hairstyles and facial details for the other team.

## Photoreal and mocap honesty
- The bundled MakeHuman-based fictional player is a game-ready rigged prototype, not photoreal scanned talent.
- The existing 15 embedded clips are procedural-baked animations, not true motion capture.
- Genuine soccer mocap still requires obtaining the Anderson Rohr 21-clip FBX pack via its $0+ checkout and retargeting the clips to the chosen 53-bone player skeleton. The source permits use in commercial projects but prohibits standalone redistribution; integrate only within the game after reviewing the terms.
- Real-device Android and successful Chromium runtime tests remain unverified.


## Stadium progression implementation — 2026-12-25
- Added a persistent nine-tier home-stadium selector to the club stadium panel (localStorage key `footballino-home-stadium-v1`).
- Defined levels 1–9 with tier names, indicative capacities from 5,000 to 70,000 and home-advantage modifiers from +2% to +18%.
- The match simulation applies the home-ground modifier to home-player effective attributes. Away players receive no home bonus.
- The 3D renderer reads the selected level, scales the bundled stadium and optional architectural kit, updates crowd-kit tint and publishes `footballino:home-stadium-ready`.
- Level 6–9 may request the high-detail venue kit on desktop even when the ordinary quality preset is lower.
- Added smoke assertions for selector, level 9, persistence, home-advantage and renderer tier integration.

## Limitations of the stadium progression
- The nine levels currently represent a progression system applied to the existing stadium model and procedural architecture; there are not nine independently authored stadium GLBs yet.
- Capacities are progression values, not verified seat counts of nine unique venues.
- The advantage is a prototype gameplay modifier applied to effective home-player attributes, not a fully simulated crowd-noise/referee-pressure model.
- The home side is currently the local home team (team 0); there is no multi-club fixture scheduler or server-side ownership system to dynamically choose any club's stadium.

## Motion capture / photoreal status
- The currently bundled 53-bone player models have 15 embedded procedural-baked clips; they are not genuine performer motion-capture recordings.
- The external 21-clip soccer mocap pack still needs checkout/download, rights verification for in-project use, retargeting to the current rig and validation. It has not been installed.
- Player models are fictional CC0 rigged assets, not photogrammetry scans or photoreal human models. Distinct body variation exists, but individually authored photoreal faces and team-specific kits remain future work.


## Economy and admin pricing integration — 2026-12-25
- Added `economy.js` as the shared price/wallet module.
- Added `admin.html` and `admin.js`: managers can edit coin and diamond prices independently for stadium levels 1–9, and adjust the player base-price formula (base value, rating exponent, prime age, age penalty, potential premium and minimum price).
- Added sequential stadium purchases, wallet deductions and persistent local demo values. The admin may set a tier to zero cost.
- Displayed computed player valuations on the squad list using the same shared pricing function.
- Added economy regression tests and expanded Chromium tests for the 3D boot, stadium purchase, wallet deduction and admin price persistence.
- Important: this is still browser-local `localStorage`, not secure server-side economy. It is not multi-user, does not authenticate administrators and must not be used for real payments until a backend transaction ledger and authorization layer exist.


## CI verification after economy/admin work
- Run `51756295658` completed successfully: static checks and Chromium runtime passed. The browser test booted the 3D scene, checked all 11 home squad price labels, bought a level-2 stadium using coins, verified wallet deduction, opened the admin page, checked all nine tiers and both currency inputs, changed a stadium price and verified persistence.
- Run `51756353638` completed successfully: static smoke and Chromium runtime both passed, including the atomic purchase path and crowd initialization regression guard.
- Run `51756593313` completed successfully: the expanded Chromium test also verified that buying a stadium updates the 3D stadium tier and crowd capacity immediately.
- Android physical-device testing remains outstanding. The local admin/economy prototype is not a secure backend.

- The newest run `51756647880` has passed static checks; its additional browser assertion for the editable player base price is still running.

## Follow-up audit — 2026-12-25 (social foundation and AI movement)
- Reviewed the 95-page Cluby reference PDF supplied by the user. Confirmed the product areas visible in the reference: club dashboard and squad, stadium/training/coach/doctor, league tables and fixtures, match reports, transfer market, social feed/follows/chat, and alliances.
- Fixed the browser-smoke failure where off-ball AI movement was too weak/non-deterministic: formation micro-movement now follows simulation elapsed time and uses a wider but still bounded movement envelope. CI run `51840419734` passed both static and Chromium jobs on commit `165330c7`.
- Added the first functional social module: authenticated public club posts, comments, follow/unfollow and a following-only feed filter. Added RLS policies on all three social tables and linked the social page from the club dashboard.
- Added shared four-section bottom navigation (Club, Leagues, Social, Alliance); cup and friendly pages remain under Leagues rather than becoming separate primary tabs.
- Added a social module regression test and CI syntax check. The latest full CI run for the current branch was still running at the time of this audit update; do not treat it as passed until GitHub Actions reports success.
- Connected Supabase currently reports zero active clubs, so multi-account end-to-end testing of social interactions, alliance membership and competitive fixtures cannot yet be completed against live club records.
- Supabase security advisor still reports five warnings for the intentionally exposed SECURITY DEFINER alliance RPCs. Their authorization checks require a separate security review and policy-level tests before production release.
- The social module is a first working slice, not feature parity yet: channels, groups, private messages, reporting/blocking, notifications and moderation remain to be implemented and tested.

- Follow-up verification: CI run `51841343010` passed on commit `0a28d704`. Both static checks and real Chromium browser smoke tests passed, including the added social feed test for loading a post, following a club, publishing a post and sending a comment. The AI movement regression now also passes in Chromium.

## Follow-up audit — staff and academy
- Applied Supabase migration `footballino_staff_and_academy`; verified `public.club_staff` and `public.academy_trials` exist.
- Verified authenticated role can execute staff hire RPC while anon cannot. Both tables have RLS enabled and owner-only read policies; mutation routes are server-side functions with club ownership and wallet row locks.
- Added club dashboard UI for coach/doctor hire or renewal and youth prospect scouting/signing, and connected the panels to Supabase refresh and wallet transaction history.
- Added static regression checks to CI. The latest CI runs were still in progress when this audit was written; do not mark the new browser/static suite passed until Actions completes.
- Scope boundary: staff effects and payroll are not wired into training/medical/economy yet. No real multi-user test can run because the project currently has no active club rows.
- Security Advisor reports the expected generic SECURITY DEFINER RPC warning for the new authenticated RPCs, alongside the existing alliance RPCs. These functions are intentionally callable by authenticated owners and perform explicit auth/ownership checks; anon execution is revoked. Review the function bodies and policy tests before production.

## Follow-up audit — staff effects and payroll
- Enabled pg_cron and scheduled `footballino-weekly-payroll` for Sundays at 00:00 UTC. Verified the cron job exists.
- Added per-club finance state with payroll cursor and outstanding debt; payroll includes active player-contract wages and active staff wages. Insufficient balance leaves the amount as debt rather than silently losing it.
- Restricted the client-facing payroll settlement RPC to the authenticated user's own active club. The global cron processor remains private and is not executable by client roles.
- Coach tiers increase training gains; doctor tiers reduce treatment cost. UI displays weekly wage estimates, payroll debt, and actual training/treatment result values.
- No live club accounts exist in this Supabase project (zero active clubs at audit time), so player training, injury treatment, and real wallet debits could not be exercised end-to-end against a real club. Static and SQL-level checks are being run.

- Hardened public RPC exposure: staff hire, academy scout/sign, and owner payroll settlement now use SECURITY INVOKER public wrappers that delegate to private SECURITY DEFINER functions. Security Advisor count dropped from 9 to 5; the remaining five warnings are the existing alliance RPCs.
- Added a safe payroll snapshot to the owner-scoped RPC response, so the dashboard does not need direct Data API access to the finance-state table.
- CI on commit `36af74a1`: static-smoke passed. Chromium runtime was still running at the time of this note; no final browser result is claimed yet.


## Follow-up audit — stadium economy
- Added a database trigger on league fixture status transitions to credit the home club with match ticket revenue exactly once and write a wallet ledger entry. Attendance is capped by the club's registered supporters and tier capacity (5,000 to 70,000); default ticket price is 25 coins.
- Added weekly stadium upkeep at 250 coins per stadium level, processed by the existing weekly payroll job. Unpaid upkeep is carried separately from salary debt and retried on later payroll runs.
- Dashboard now shows weekly venue upkeep, outstanding maintenance debt and the ticket revenue rule. Wallet history includes match ticket income and stadium maintenance debits.
- SQL verification passed for tier-1 (5,000 attendance / 125,000 coins), tier-9 (70,000 / 1,750,000 coins), zero supporters (zero revenue), and exactly one installed fixture trigger.
- No active clubs are currently present, so an actual club wallet credit and scheduled debit could not be exercised end-to-end. Browser CI still needs to finish.
