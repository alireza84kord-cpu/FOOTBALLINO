# Footballino 3D character assets

## Rigged match-player source

Use the **Footballer** GLB from Vinish.dev's athlete library:
- Source page: https://vinish.dev/free-3d-models/athletes
- Asset: Footballer (13,880 triangles, approx. 705 KB)
- Rig: 17-bone humanoid skeleton
- Included clips: Idle, Walk, Run
- License: Creative Commons Attribution 4.0 (CC BY 4.0)
- Required credit in the game: "Footballer" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0.

The source page describes the asset as a red shirt, white shorts, red socks and black studded boots. Recolour it for the two Footballino teams after import; retain the attribution and note the modification.

## Install

1. Download the Footballer GLB from the source page above.
2. Put it in this repository at `assets/players/footballer.glb`.
3. Configure the runtime before the match scene starts:

```js
window.FOOTBALLINO_ASSETS = {
  playerHome: '/assets/players/footballer.glb',
  playerAway: '/assets/players/footballer.glb'
};
```

The current Three.js match scene already contains a GLTFLoader character pipeline. It reads embedded animation clips and can select Idle/Walk/Run. The source asset does not include football-specific kick, tackle, dive or celebration clips; those need separate authored or licensed motion clips and retargeting.

## Important fidelity note

This rigged character is suitable for a real-time prototype, but it is not a photoreal AAA scan. A photoreal result requires higher-resolution skin/face/hair/kit textures, a more detailed rigged player model, and football-specific motion capture. Do not describe the current asset as photoreal.


## Licensed football motion capture source

Soccer motion pack by Anderson Rohr:
- Source: https://andersonrohr.gumroad.com/l/mocap_pack5
- 21 FBX clips, 60 fps, with Rokoko Default, iClone and UE5 Manny skeleton variants.
- Includes 3 dribbles, juggling, throw-in, side-foot and power kicks, penalties, 3 goal celebrations, 3 goalkeeper saves, 2 defending clips and card reactions.
- The author permits free personal and commercial project use; attribution is optional.
- Do not redistribute or repackage the source pack as a standalone download.
- Import the FBX files into a local asset pipeline, retarget to the selected player rig, bake to GLB clips or glTF animation files, and verify foot contact/root motion before shipping.
- This pack does not list a dedicated sprint/run loop or slide tackle. Source those separately or author them; do not relabel a defending clip as a slide tackle.

## Stadium asset candidate

Original generic Football stadium by Innerscene:
- Source page: https://www.innerscene.com/tools/library/3d-parts/football-stadium-f7b93967
- Direct download page endpoint: https://www.innerscene.com/api/library/football-stadium-f7b93967/download
- GLB, approximately 11 MB; authored in metres; generic two-tier bowl, estimated 42,000 seats, roof trusses, facade, pitch and 92 floodlights.
- License: CC0 public domain dedication; commercial modification and redistribution permitted without attribution.
- This is a licensed base asset, not a bespoke Footballino design. Brand-specific dressing (club colors, LED boards, banners, scoreboards, lighting mood, tunnel, camera positions and crowd) must be added by Footballino.
- Do not wire the remote URL as a runtime dependency in production. Download, verify, optimize, and commit the GLB to `assets/stadium/` so Android users are not dependent on a third-party host.

## Import status

These sources have been reviewed for their published licenses, but the binary files have **not** yet been downloaded or added to the repository. Do not mark the mocap or stadium integration complete until the actual files are present, inspected, retargeted, and tested in the browser and on Android.
