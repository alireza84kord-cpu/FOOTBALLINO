# Footballino soccer motion-capture pack

## Source pack

The selected source variant is **UE5 Manny**: 21 soccer-action FBX clips, approximately 81 MiB, committed under `source/UE5/`. The clip names, expected sizes and original SHA-256 values are recorded in `UE5_MANIFEST.json`; the committed files also include `source/UE5/SHA256SUMS.txt`.

Included actions:
- Dribble 1–3 and juggling 1–3
- Throw-in
- Side-foot kick and power kick
- Penalty kick 1–2
- Goal celebration 1–3
- Goalkeeper save 1–3
- Defending 1–2
- Yellow card and yellow/red card

## Browser runtime

Footballino's live match is rendered with Three.js and rigged GLB player models, not Unreal Engine. The Unreal Engine 5.6 / MetaHuman guide and its `.uasset` retarget-pose asset are therefore not directly loadable by the browser runtime.

The existing `match3d.js` integration uses Three.js `FBXLoader`, maps the 21 UE5 Manny clips, and retargets animation tracks to the Footballino player rig. It loads a small essential set first and requests less common clips on demand. The `source/UE5/READY.json` marker enables this loader after the source assets are published.

## Runtime action mapping

- Dribble: three dribble clips
- Pass / shot: side-foot and power kicks
- Penalty: two penalty kicks
- Goalkeeper save: three save clips
- Defending / tackle: two defending clips
- Goal: three celebration clips
- Throw-in: throw-in clip
- Cards: yellow and yellow/red card clips

Juggling clips are included in the source pack for later use; they are not currently part of the essential match-event set.

## Validation boundary

Publishing the source files and enabling the loader does not prove that the clips play correctly. The deployed website still needs browser checks for asset delivery, FBX parsing, bone retargeting, all 22 player rigs, event transitions, mobile performance and cleanup after leaving a match. See `IMPORT_STATUS.md` for the current checklist and verified/unverified distinction.
