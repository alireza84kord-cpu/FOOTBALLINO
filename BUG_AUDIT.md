# Footballino Bug Audit — 2026-12-25

## Scope
Source-level audit of `index.html`, `match.js`, `match3d.js`, `style.css`, and the repository smoke-check workflow. This is not a browser/device runtime certification.

## Findings and fixes in this pass
- **WebGL startup could abort the 3D module:** `THREE.WebGLRenderer` construction was unguarded. It is now wrapped in a try/catch; when WebGL initialization fails, the 3D CSS mode is removed so the existing 2D pitch canvas is visible.
- **Stadium replacement did not hide Group objects:** the previous filter hid only individual Mesh instances, leaving procedural stand Groups visible beside the imported stadium. Successful stadium loading now hides every registered legacy stadium root, including Groups.
- **Duplicate spectator geometry:** two separate crowd systems were being rendered together. The earlier 8 × 160 crowd batch was removed; the detailed heads, bodies and arms remain. Detailed bodies and heads now receive subtle motion, while arm waving remains throttled to every other frame.
- **Player appearance variety:** the procedural players already varied skin tone, hair color, eye color and facial hair; this pass adds subtle per-player body scale variation. This is not a substitute for unique professionally authored player models.

## Static checks
- HTML IDs referenced by the match scripts exist and there are no duplicate HTML IDs.
- The 2D match script loads before the 3D module.
- The 3D render loop, WebGL initialization fallback, GLB loader, stadium Group hiding, detailed crowd animation, distinct motion-clip aliases, and hidden-tab pause are checked by `scripts/smoke-check.mjs`.
- Latest source syntax was parsed successfully for `match.js`, `match3d.js` (after removing its browser-module import for parser-only validation), and `scripts/smoke-check.mjs`. The GitHub Actions run on the earlier intermediate commit failed because the first WebGL fallback draft used an illegal top-level `return`; that was corrected afterward. A fresh Actions result for the corrected head commit is not yet available.
- GitHub Actions runs JavaScript syntax checks and the smoke script on pushes and pull requests.

## Remaining risks / required real-device tests
- Android browser runtime testing has not been performed in this pass; no connected Android device was available to the remote test environment.
- External GLB URLs still depend on network availability and CORS. Test both successful and failed downloads on Android.
- The default home and away player GLB URLs still point to the same base asset. Separate team assets can be supplied through `window.FOOTBALLINO_ASSETS`; bespoke per-player photoreal models have not yet been added.
- The character animation system maps imported clip names to idle, run, dribble, pass, shot, tackle, goalkeeper dive and celebration actions when matching clips exist. Real motion-capture clips are not currently bundled, so procedural motion remains the fallback.
- The stadium uses a remotely loaded bowl asset plus procedural details/crowd; exact fit, materials, and frame rate need visual browser testing.
- Run a complete match on Android: kickoff, pause/resume, player drag, goal/replay, resize/orientation change, WebGL unavailable, and external asset failure.

## Product scope note
The current app is still a prototype. The transfer, medical, stadium-management and training panels are presentation-only; club data is not connected to accounts or a backend.
