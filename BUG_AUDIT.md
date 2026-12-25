# Footballino Bug Audit — 2026-12-25 (latest verified source pass)

## Scope
Reviewed the complete tracked source tree on the default branch, including the match engines, HTML wiring, smoke tests, asset notes and Actions workflow. Ran local source-level parsing and structural checks through the connected GitHub environment. Added a headless Chromium runtime job to CI. No Android device is connected, so Android runtime/performance tests remain unperformed.

## Critical bug found in this pass
- **Undefined `crowdPalette` runtime reference:** the detailed crowd creation loop indexed `crowdPalette`, but no declaration existed. This would throw during module initialization before the 3D match scene could finish booting. Added the missing palette before spectator instancing and added a regression assertion to the smoke test.

## Other source corrections
- **Home/away player asset URL collision:** both teams silently loaded the exact same external GLB. The away team now uses only a separately configured `FOOTBALLINO_ASSETS.playerAway` URL; if none is provided or it matches the home URL, the away side keeps its independent procedural model rather than silently cloning the same source. A genuinely distinct licensed away GLB is still needed.
- **Late GLB completion after scene exit:** player and stadium callbacks now dispose the just-loaded geometry/material/texture resources if the 3D scene has already been torn down.
- **Render lifecycle:** hidden-tab RAF cancellation/resume and idempotent scene teardown dispose scene geometry, materials, textures, animation mixers, render lists, ResizeObserver, listeners and WebGL renderer/context.
- **WebGL initialization failure:** the module falls back to the existing 2D pitch.
- **Duplicate crowd generation and legacy stadium group visibility:** earlier corrections remain in place.

## Source-level validation on current head
- JavaScript parser checks passed for `match.js`, `match3d.js`, and `scripts/smoke-check.mjs`.
- HTML ID scan: zero duplicate IDs and zero missing IDs referenced by `match.js`.
- Smoke checks assert crowd palette initialization, separate home/away asset configuration, 3D lifecycle disposal, WebGL fallback and late-loader cleanup.
- GitHub Actions now includes a headless Chromium runtime job using SwiftShader. The first run is currently in progress; do not mark it passed until its job conclusion is success.

## Assets and licensing status
- No bespoke photoreal player models, motion-capture FBX files, or stadium GLB have been added to the repository yet.
- Home team still defaults to the externally hosted Vinish rigged footballer GLB (CC BY 4.0); this is a low-poly prototype model, not photoreal. Away team currently falls back to procedural visuals until a distinct GLB is configured.
- The Anderson Rohr soccer motion pack is licensed for use in commercial projects according to the source page, but its FBX files have not been downloaded, retargeted or integrated.
- The Innerscene stadium GLB is CC0 according to its source, but it remains an external runtime dependency; it has not been downloaded, inspected, optimized or bundled locally.
- The procedural stands, lighting and crowd are not a bespoke photoreal stadium.

## Device/browser test status
- Headless Chromium CI test has been added and is pending on the current commit.
- No Desktop Commander devices are connected. Physical Android testing (mid-range and low-end devices, frame rate, memory, thermal stability, orientation, pause/resume, asset loading and WebGL fallback) is not possible until a device is connected.

## Required next steps
1. Download and verify licensed GLB/FBX assets, inspect their rigs, textures and animations, then commit them under `assets/3d/` with license/creator/hash manifest.
2. Add distinct home, away and goalkeeper models; do not rely on one GLB recolored for both teams.
3. Retarget soccer motion clips to the chosen rig; verify root motion, contact, and transitions for run, dribble, pass, shot, tackle, keeper saves and celebrations.
4. Replace remote stadium dependency with a locally bundled, optimized stadium and design Footballino-specific architecture/branding, seating, roof, LED boards, tunnel and camera positions.
5. Add crowd event reactions, stadium audio and performance tiers.
6. Run browser CI to completion, then test on real Android hardware and profile FPS/memory/thermal performance.

## Product scope note
Transfer, medical, stadium-management and training panels remain presentation-only; club data is not connected to accounts or a backend.
