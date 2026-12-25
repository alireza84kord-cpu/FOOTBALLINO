# Footballino motion-capture and animation assets

## 21-clip soccer pack

The user supplied `Mocap_Pack_05_Soccer.zip`. Its archive was opened successfully and contains 21 soccer-specific motion clips in three FBX skeleton variants:

- `mocap/Rokoko_Default/`
- `mocap/iClone/`
- `mocap/UE5/`

The runtime integration targets the Rokoko Default FBX variant. The 21 source clips are:

1. Dribble 01
2. Dribble 02
3. Dribble 03
4. Juggling 01
5. Juggling 02
6. Juggling 03
7. Throw-in
8. Side-foot kick
9. Power kick
10. Penalty kick 01
11. Penalty kick 02
12. Goal celebration 01
13. Goal celebration 02
14. Goal celebration 03
15. Goalkeeper save 01
16. Goalkeeper save 02
17. Goalkeeper save 03
18. Defending 01
19. Defending 02
20. Yellow card
21. Yellow and red card

## Runtime integration

`match3d.js` now uses Three.js `FBXLoader` for the 21 named FBX clips and connects them to the existing player `AnimationMixer` pipeline. It normalizes common Mixamo/Rokoko bone-name prefixes, keeps quaternion bone tracks, and intentionally drops FBX root-position tracks so the match simulation remains authoritative for world movement and ball interaction.

The clips are mapped to football events/states:

- Dribble clips → ball carrier
- Side-foot kick → pass/kick
- Power kick → shot
- Penalty clips → penalty action alias
- Goal celebrations → goal event
- Goalkeeper saves → save event
- Defending clips → tackle/defending event
- Card clips → yellow/red-card events
- Juggling and throw-in → callable action aliases

The runtime exposes `window.FOOTBALLINO_ANIMATION_PACK_STATUS` with loaded/retargeted/retargetedRigs/expectedRetargets/total/ready/enabled values and records missing FBX URLs in `window.FOOTBALLINO_MOCAP_ERRORS`. Existing GLB/procedural animations remain as fallbacks when a clip or rig cannot be loaded.

## Required asset placement

The archive's FBX binaries are not committed in this code change. Extract the 21 files from `mocap/Rokoko_Default/` into:

`assets/3d/mocap/Rokoko_Default/`

Keep the filenames unchanged. The application must be served from the repository root over HTTP(S), not opened through `file://`. After the 21 files are present, set `window.FOOTBALLINO_ENABLE_SOCCER_MOCAP = true` before `match3d.js` runs. The pack is intentionally disabled by default while the FBX binaries are absent, preventing 21 failed network requests.

## Validation status

- Archive readability and the 21 clip filenames: verified.
- Runtime FBX loader, manifest, event aliases and fallback wiring: committed on the feature branch.
- FBX-to-GLB bone compatibility: **not yet validated**. The source FBX binaries must be placed at the paths above and the browser runtime must report all 21 clips loaded and retargeted.
- Foot contact, facing direction, root-motion drift, transition quality, 22-player performance and real Android FPS: **pending live browser/device testing**.

Do not mark the 21 mocap clips fully integrated until the runtime status is ready and the visual checks pass on both home and away player rigs.

## Existing CC0 locomotion pack

The eight general-purpose CC0 clips under `assets/3d/animations/kinemiq-cc0/` remain available as fallback locomotion/recovery animations. They are not soccer-specific motion capture and must not be described as such.
