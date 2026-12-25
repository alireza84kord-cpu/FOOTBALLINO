# Footballino motion-capture and animation assets

## Licensing and acquisition status

- **Soccer mocap pack (21 clips, Anderson Rohr):** free at $0+; FBX at 60 fps with Rokoko Default, iClone and UE5 Manny skeleton variants. It permits personal and commercial game use, but Gumroad checkout requires a delivery email. It is **not downloaded or integrated yet**.
- **CC0 starter pack (35 humanoid game animations, KinemIQ/Quaternius):** free for commercial use under CC0 1.0. This is a general game-animation pack, **not a soccer-specific motion-capture pack**. Eight useful locomotion/recovery/jump clips have been downloaded into `assets/3d/animations/kinemiq-cc0/` and wired to the match runtime.
- **Rokoko sports pack (12 clips):** free for commercial projects, FBX, Mixamo skeleton; access requires a registration form. Not downloaded.
- **167-clip paid pack:** not purchased and will not be purchased without explicit budget approval.

## Imported CC0 clips

- Idle relaxed
- Jog forward
- Sprint
- Walk forward
- Get up from ground
- Jump take-off
- Jump in air
- Jump landing

The upstream animations use a 66-bone humanoid rig. Footballino's match-player GLBs use a 53-bone rig. The runtime maps animation tracks to matching bone names case-insensitively, drops unmatched helper/finger tracks, and keeps quaternion tracks so the match simulation remains responsible for player world-position and ball movement. Each imported clip is attached to each home/away player mixer when its model becomes ready.

## Import and validation pipeline

1. Preserve the original source archive and CC0 license notice.
2. Inspect the source skeleton and clip names before importing.
3. Retarget each clip to both match-player rigs and validate root motion, foot contact, facing direction and scale.
4. Use looping clips for idle/jog/walk and one-shot clips for recovery/jump/event actions.
5. Blend transitions and enforce one active locomotion state per player; event clips must not remain in an infinite loop.
6. Test all 22 players on mobile and desktop, including low-performance fallback.

## Runtime status

The current Three.js match scene has an external GLB animation loader and a retargeter for the eight CC0 clips above. The bundled player GLBs also contain 15 prototype clips; project documentation identifies those clips as procedural rather than real mocap. The 21-clip soccer-specific real mocap pack remains pending because its free Gumroad checkout requires a delivery email. Do not report real soccer mocap as complete until that pack (or an equivalent licensed soccer mocap source) is imported, retargeted and validated in a live match.
