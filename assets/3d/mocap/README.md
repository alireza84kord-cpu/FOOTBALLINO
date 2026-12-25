# Footballino motion-capture and animation assets

## Licensing and acquisition status

- **Soccer mocap pack (21 clips, Anderson Rohr):** free at $0+; FBX at 60 fps with Rokoko Default, iClone and UE5 Manny skeleton variants. It permits personal and commercial game use, but Gumroad checkout requires a delivery email. It is not bundled or integrated yet; do not claim it is installed until the archive is actually received, inspected and retargeted.
- **CC0 starter pack (35 humanoid clips, KinemIQ/Quaternius):** free for commercial use under CC0 1.0. Includes general locomotion and game actions on a 66-bone humanoid skeleton. This is a supplemental source, not a substitute for the soccer-specific 21-clip mocap pack.
- **Rokoko sports pack (12 clips):** free for commercial projects, FBX, Mixamo skeleton; access requires a registration form. Not downloaded.
- **167-clip paid pack:** not purchased and will not be purchased without explicit budget approval.

## Import pipeline

1. Preserve the original source archive and license notice.
2. Inspect the source skeleton and clip names before importing.
3. Retarget each clip to both match-player rigs (home and away) and validate root motion, foot contact, facing direction and scale.
4. Use locomotion clips for state-driven movement (idle, jog, sprint); use one-shot clips for pass, shot, tackle, save and celebration.
5. Blend transitions and enforce one active locomotion state per player; event clips must not remain in an infinite loop.
6. Test all 22 players on mobile and desktop, including reduced-motion / low-performance fallback.

## Runtime status

The current Three.js match scene can play clips embedded in the two player GLBs using AnimationMixer. The bundled player GLBs contain 15 prototype clips; project documentation identifies those clips as procedural rather than real mocap. External FBX/GLB source clips have not yet been retargeted to the match rigs. The runtime must not report mocap as ready until the imported clips pass rig-compatibility checks and an in-match validation run.