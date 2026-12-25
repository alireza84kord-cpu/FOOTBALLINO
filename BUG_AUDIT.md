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
The imported character is rigged (53 bones) and has 15 embedded animation clips. Its source documentation explicitly says those clips are baked from a procedural pose model, not captured by a motion-capture performer. It is a useful animated fictional prototype character, not a photoreal scan or genuine mocap. The currently configured match LOD is applied to the home team; the away side still uses its separate procedural fallback until a distinct rigged model and material/retarget pipeline are ready. Each rigged instance now receives small deterministic physique proportions, while the procedural fallback varies skin, hair and face details.

## Stadium download status
A GitHub Actions workflow is now configured to replace the existing ~2 MB, 18,770-triangle Mint blockout with Innerscene's CC0 11 MB stadium (two-tier, estimated 42,000 seats, roof trusses, hospitality ring and 92 floodlights). The replacement is pending the workflow's download, GLB validation and commit; it is not yet counted as installed. The runtime prefers the local stadium path and retains its fallback if the file is absent.

## Test status
- Static source checks passed on the earlier CI commit, including JavaScript syntax and DOM wiring.
- The previous Chromium run exposed a real module-loading bug: GLTFLoader imports the bare specifier `three`, but the page had no import map. Added an import map in `index.html` mapping `three` to the same pinned Three.js module URL. Chromium launch flags and diagnostics were also improved. The CI run after this import-map fix is queued/in progress; do not mark browser runtime as passed until it concludes successfully.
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
