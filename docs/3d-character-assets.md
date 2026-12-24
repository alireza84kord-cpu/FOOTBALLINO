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
