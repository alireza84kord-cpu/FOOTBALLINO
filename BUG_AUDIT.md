# Footballino Bug Audit — 2026-12-25

## Scope
Reviewed `index.html`, `match.js`, `match3d.js`, and `style.css` by source inspection. No browser/device runtime or automated test runner is configured in the repository.

## Confirmed issue fixed
- **Duplicate player geometry after GLB character loading:** `upgradePlayerVisual()` hid only a short allow-list of procedural meshes. Facial features, hair strands, footwear and other procedural pieces remained visible under/over the imported GLB, causing overlapping geometry and visibly broken character silhouettes.
- **Fix:** register every top-level procedural child in `group.userData.proceduralVisuals` before the selection ring is added. When a GLB finishes loading, the full procedural character is hidden before the imported model is shown.
- Fixed in `match3d.js`, commit `bb36ad8c672b38d531c5754953375561b17a78f6`.

## Static checks passed
- All IDs referenced by `match.js` / `match3d.js` exist in `index.html`.
- No duplicate HTML IDs found.
- The 2D match script loads before the 3D module, so the shared match state is initialized first.
- Stadium and player GLB loading have error callbacks and the procedural stadium/player renderer remains available as fallback.
- The player GLB replacement now hides the complete procedural top-level character assembly.

## Risks / follow-up tests required
- No `package.json`, test runner, or repository CI workflow was found; no automated syntax, browser, or gameplay tests could be executed.
- WebGL context creation is not wrapped in a fallback `try/catch`; devices without WebGL may fail to initialize the 3D layer (the 2D match code remains separate).
- External GLB URLs require network access and permissive CORS; test both successful and failed downloads on Android.
- Imported player GLB animation clips and stadium dimensions/materials must be checked visually in a real browser. Static source inspection cannot certify photorealism, frame rate, or correct scale.
- Run a complete match on Android: kickoff, pause/resume, player drag, goal/replay, resize/orientation change, and external asset failure.

## Important product limitation observed
The current `index.html` explicitly labels the app as a demo and says club data is not connected to accounts/server; the transfer, medical, stadium and training panels are currently presentation-only. This is not a rendering bug, but must be addressed before describing the product as a complete online club-management game.
