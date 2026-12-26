# UE5 motion-capture import status

Updated: 2026-12-27

## Published source assets

- Variant: UE5 Manny
- Clips: 21 / 21
- Location: `assets/3d/mocap/source/UE5/`
- Payload: approximately 81 MiB (21 binary FBX files)
- Integrity manifest: `SHA256SUMS.txt` and `../UE5_MANIFEST.json`
- Runtime gate: `READY.json` now reports `clip_count: 21` and enables the existing loader.

The source files are committed to the public GitHub repository. The old status that said the FBX files were not published is obsolete.

## Existing runtime integration

`match3d.js` already contains:
- Three.js `FBXLoader` and a lazy/essential clip-loading path.
- A 21-clip UE5 Manny manifest in code.
- Quaternion-track retargeting to the live GLB player rig.
- Action aliases for dribbling, kicking/passing, penalties, defending, goalkeeper saves, celebrations, throw-ins and cards.
- A diagnostics object exposed as `window.FOOTBALLINO_3D_DIAGNOSTICS()`.

The essential set is loaded first; less common clips are loaded on demand. The 21 source files are not all downloaded at initial page load.

## What is and is not verified

**Verified from repository state:** all 21 named FBX files and the checksum file are present in the repository; the runtime gate has been enabled.

**Not yet verified:** successful HTTP delivery from the deployed Pages/CDN origin, successful parsing of every FBX in a real browser, correct bone retargeting on the live GLB models, simultaneous playback across all 22 players, and Android/mobile memory/performance.

Do not describe the mocap pack as fully tested or visually validated until those browser and mobile checks pass.

## Next validation

1. Open a live match with DevTools/network logging.
2. Confirm `READY.json` returns 200 and reports 21 clips.
3. Confirm essential FBX requests return 200 and diagnostics report loaded clips without failures.
4. Trigger dribble, shot/pass, goalkeeper save, tackle and goal celebration.
5. Exercise the remaining lazy-loaded throw-in, penalty and card clips.
6. Confirm all 22 rigged players can receive retargeted clips and that leaving the match disposes mixers, geometry and materials.
