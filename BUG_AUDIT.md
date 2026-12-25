# Footballino Bug Audit — 2026-12-25 (latest pass)

## Scope and limits
Reviewed the current default-branch source for `index.html`, `match.js`, `match3d.js`, `scripts/smoke-check.mjs`, and the GitHub Actions workflow. Parsed JavaScript syntax in an isolated runtime and ran source-level DOM/reference checks. No browser runtime or Android device was available; Desktop Commander reported that no devices are connected.

## Newly found and fixed
- **Render loop continued scheduling frames while the tab was hidden.** The old loop requested another animation frame before checking `document.hidden`, so it kept waking the CPU/GPU while hidden. It now cancels the RAF on visibility loss and resumes on visibility return.
- **No complete Three.js teardown.** The renderer, render lists, GPU context, geometries, materials, textures, animation mixers, resize observer and event listeners had no unified cleanup path. Added idempotent `dispose3D()`, disconnects observer/listeners, stops mixers, disposes scene resources and renderer, and releases the WebGL context on `pagehide`.
- **Late GLB callbacks after teardown.** Player and stadium loader callbacks now check the disposed flag before mutating the scene.
- Existing fixes remain: WebGL init fallback, duplicate crowd removal, hide all legacy stadium roots (including Groups), and crowd body/head motion throttling.

## Validation performed on latest code
- JavaScript parser checks passed for `match.js`, `match3d.js`, and `scripts/smoke-check.mjs`.
- HTML ID check: no duplicate IDs; no missing IDs referenced by `match.js`.
- Static assertions pass for renderer disposal, observer cleanup, RAF pause/resume and asynchronous loader guards.
- GitHub Actions run list query for the latest smoke-test commit returned no run. Do not treat this as an Actions pass.

## Asset and licensing audit
- The default home and away character URL still points to the same external GLB. This is a known defect, not resolved in this pass.
- The Vinish footballer GLB is advertised as rigged with Idle/Walk/Run and CC BY 4.0; it is not photoreal and does not provide the full soccer action set.
- Mint's soccer player / footballer / goalkeeper GLBs are CC0 but documented as static meshes with no skeleton or animation clips; they are unsuitable as the animated match player base without rigging.
- Anderson Rohr's soccer mocap pack contains 21 FBX animations at 60 fps and permits personal/commercial use, but its download requires completing the creator's $0+ Gumroad checkout. It has not been downloaded or integrated.
- The Innerscene stadium GLB is CC0 and described as a complete 42,000-seat, two-tier bowl; the existing project currently references its external download URL. It has not been copied into the repository.
- The smaller Mint Football Stadium GLB is CC0 but is a lightly detailed background/set-dressing model, not a photoreal stadium replacement.

## Remaining required work
1. Download, verify, and commit licensed GLB/FBX files into `assets/3d/`; preserve source URLs, license text, creator, file hashes, and modification notes in an asset manifest.
2. Obtain distinct rigged home/away player models and goalkeeper model; ensure animation skeleton compatibility or retarget mocap clips.
3. Convert/retarget the 21 soccer FBX mocap clips to the chosen player rig; map run, dribble, pass, shot, tackle/defend, keeper saves, throw-in, cards and celebrations. Verify root motion and foot/ball contact.
4. Replace external stadium dependency with a locally bundled, scaled and tested stadium; inspect model orientation, field aperture, pitch scale, crowd placement, lighting and occlusion.
5. Add runtime browser tests for kickoff, pause/resume, match events, replay, resize/orientation, asset load failure, WebGL unavailable, pagehide teardown and return-from-background.
6. Run Android tests on at least a mid-range and a lower-end device; measure FPS, memory, load time and thermal behavior.

## Product scope note
The app remains a prototype. Transfer, medical, stadium-management and training panels are presentation-only; club data is not connected to accounts or a backend.
