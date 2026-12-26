# Footballino soccer motion-capture pack

## Archive inspection

The user-provided `Mocap_Pack_05_Soccer.zip` was opened and inspected. It contains 21 soccer actions in three FBX skeleton variants: `iClone`, `Rokoko_Default`, and `UE5`. It also includes the `RTG_RKK_to_MH` Unreal Engine retarget-pose assets and an 8-page UE5.6 import guide.

The selected source variant for the web match pipeline is `UE5 Manny` (21 binary FBX clips, approximately 84.5 MB uncompressed). The source FBX headers and SHA-256 hashes were checked. See `UE5_MANIFEST.json`.

## Included actions

- Dribble 1–3
- Juggling 1–3
- Throw-in
- Side-foot kick
- Power kick
- Penalty kick 1–2
- Goal celebration 1–3
- Goalkeeper save 1–3
- Defending 1–2
- Yellow card
- Yellow and red card

## Import guide findings

The supplied guide is for Unreal Engine 5.6 / MetaHuman. Pages 2–7 describe copying `RTG_RKK_to_MH` into the Unreal project's Content folder, importing animation FBXs with no skeleton selected, then using Retarget Animations with the target MetaHuman skeleton and the custom retarget pose asset. That `.uasset` retarget asset is Unreal-specific; it cannot be loaded by the browser Three.js runtime.

Footballino's live match uses Three.js and rigged GLB player models. Therefore the UE5 FBX clips must be parsed with FBXLoader and their animation tracks retargeted to Footballino's 53-bone player rig. The archive has been inspected, but the FBX binary files are not yet in the GitHub repository and are not yet runtime-integrated. Do not claim mocap integration is complete until the 21 files are imported, bone mapping is verified, and 22-player Chromium/mobile playback tests pass.

## Import source files

Run from the repository root:

```bash
bash scripts/import-soccer-mocap.sh /path/to/Mocap_Pack_05_Soccer.zip
```

This extracts only the 21 UE5 Manny FBX files into `assets/3d/mocap/source/UE5/` and writes SHA-256 checksums. The iClone and Rokoko variants remain in the original archive and are not duplicated in the web build.

## Runtime integration plan

1. Load the FBX files with Three.js `FBXLoader`.
2. Inspect skeleton/bone names and animation clip durations for all 21 actions.
3. Retarget quaternion tracks to the live player GLB rig; do not copy source root translation into match simulation coordinates.
4. Map clips to events: dribble, juggle, throw-in, kick, penalty, save, celebration, defend and cards.
5. Blend looping locomotion separately from one-shot football actions and restore the base pose after each event.
6. Verify all 22 player mixers, event transitions, mobile memory use, and disposal on leaving the match.
