# Footballino 10.5 — Release Candidate Test Plan

> Status: NOT RELEASE-READY. This document defines gates; it is not evidence that they have passed.

## Release principles
- Do not advertise a feature as complete until its server path, UI path, permissions, failure states, and mobile behavior have been exercised.
- Keep Supabase as the authoritative source for accounts, wallets, league membership, match results, social data, and moderation.
- Keep the match engine authoritative. The 3D client and replay consume persisted official events and snapshots; they never calculate or overwrite the official score.
- Keep the support account outside every league intake, pyramid, fixture, ranking, reward, and club-opponent query.
- Human league intake occurs only in the Friday (Asia/Tehran) allocation window. New human accounts created mid-season wait until the next eligible Friday; they replace AI entries before pyramid expansion.
- Store only original Footballino code/art and properly licensed assets. Use Cluby.ir as a UX reference for familiar flows, not as permission to copy proprietary source, images, branding, or media.

## Required automated gates
- [ ] JavaScript syntax checks, Deno type checks, HTML/DOM smoke checks.
- [ ] League pyramid: 10 clubs per group, deterministic fixture uniqueness, no self-play, home/away balance, automatic round execution, standings, season rollover, promotion/relegation, and AI replacement before expansion.
- [ ] Friday intake: pre-allocation registration, mid-season registration, duplicate/disabled clubs, concurrent registrations, and support exclusion.
- [ ] Match engine: deterministic seed replay, roster/role validation, fatigue/tactics/keeper influence, event-to-score integrity, shots/on-target/goals/saves reconciliation, card counts, player statistics, and duplicate fixture idempotency.
- [ ] 3D: every official event has ball and 22-player snapshots; replay uses only persisted snapshots; missing model/animation falls back safely; disposal releases GPU resources.
- [ ] Economy: server-only wallet mutations, idempotency, bounds, admin audit log, and all real payments disabled until a verified payment provider is integrated.
- [ ] Training/medical: server-authoritative progression, fatigue/recovery, injury severity, treatment duration, recovery progression, and return-to-play restrictions.
- [ ] Social/messenger: private-message access isolation, group/channel membership, moderation, blocking/reporting, upload validation, storage permissions, and realtime reconnect.
- [ ] Admin: support-only access verified server-side; no admin entry point or admin controls rendered for ordinary accounts; audit every privileged mutation.
- [ ] Browser: desktop and Android-sized viewports, keyboard/touch controls, empty/loading/error states, offline/reconnect, and no console/page errors.
- [ ] Dependency and secret scan; no service-role key or private credentials in client bundles.

## 20-account closed pilot
Create 20 independent test accounts with separate credentials and devices/browser contexts. Do not use the support account as a player. Keep test accounts clearly marked and use a staging Supabase project.

Suggested cohort:
- 12 human club owners active in the same test window.
- 4 accounts that register before Friday allocation.
- 4 accounts that register after league kickoff and must wait for the next Friday.
- At least 4 AI clubs to verify replacement before division expansion.
- One moderator account only if moderation is part of the pilot; no moderator gets admin privileges by default.

### Pilot scenarios
1. All 20 users sign up, sign in, sign out, refresh, and recover access through the documented support flow.
2. Run concurrent profile, squad, opponent, and league reads from all 20 sessions.
3. Before Friday allocation, eligible humans replace AI entries; assert no group exceeds 10 and support is absent.
4. Register users mid-season; assert they do not enter fixtures until next Friday.
5. On Friday, run allocation twice and concurrently; assert idempotency and no duplicate club entries.
6. Run at least one complete league round with human-vs-human and human-vs-AI fixtures; confirm each result is written once.
7. Verify every table, report, player statistic, and 3D replay matches the official event record.
8. Exercise training, recovery, injuries, store display, social posts, comments, follows, DMs, groups, channels, block/report, and moderation.
9. Attempt unauthorized admin, wallet, result, chat, and league writes from ordinary accounts; all must be denied server-side.
10. Repeat on at least two Android devices, including a lower-memory device; record crashes, frame rate, load time, and thermal behavior.

### Pilot evidence to collect
- Account/session count and concurrent active sessions.
- p50/p95 response time and error rate for key read/write operations.
- Match generation duration, duplicate-result count, and event/stat reconciliation failures.
- Mobile startup time, memory pressure, crash-free sessions, and 3D frame-rate range.
- Screenshots/video of key flows, sanitized logs, and issue IDs for every defect.

## Go / no-go criteria
- Zero open critical/high security or data-integrity defects.
- Zero mismatch between official score, events, match report, player stats, and replay.
- Zero support-account league entries or admin controls visible to non-support accounts.
- Zero duplicate wallet, league-entry, or match-result mutations under retry/concurrency.
- All automated CI jobs green on the exact release commit.
- 20-account pilot completed with no blocker; all remaining defects triaged and accepted explicitly.
- Real payments remain disabled until provider integration, webhook signature verification, reconciliation, refunds, and security review are complete.
- Production hosting is purchased only after the closed pilot passes and capacity/cost requirements are measured.

## Known pre-pilot limitations to resolve
- The repository's match engine currently identifies itself as 5.5; a 10.5 label must not be applied until substantive engine changes and new regression tests are merged.
- Existing browser smoke tests use mocked Supabase responses. They do not prove real 20-user concurrency or production RLS behavior.
- Android CI builds a debug APK. It is not a signed production release.
- FBX source assets being present does not prove all 21 animations are retargeted and playing correctly on the live player rig.
- Static checks and screenshot reviews do not replace physical Android device testing.
