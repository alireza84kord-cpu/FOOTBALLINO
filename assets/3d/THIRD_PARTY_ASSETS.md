# Third-party 3D assets

## Rigged fictional football player

The following files are bundled under the CC0 1.0 public-domain dedication:

- `assets/3d/players/footballino-player.glb` — high-detail 19,358-triangle player, 53 bones, 15 animation clips.
- `assets/3d/players/footballino-player-match.glb` — match LOD, 7,385 triangles, 53 bones, 15 clips.
- `assets/3d/players/footballino-player-low.glb` — low LOD, 3,491 triangles, 53 bones, 15 clips.

Source: [ArjunD717/Web-Based-Football-Game](https://github.com/ArjunD717/Web-Based-Football-Game), `assets/characters/`.

The source asset documentation identifies the character as Avery Cole, a fictional player, and describes its MakeHuman/MPFB anatomical base as CC0 1.0. The source notes that the 15 clips are baked from a procedural pose model, not hand-authored motion capture. Accordingly, Footballino does **not** label these clips as real mocap. The mesh is a rigged, animated prototype character, not a photoreal scan. The model's fixed kit palette is not yet a full per-team material system.

The files were copied without modification. Keep this notice with the assets. The source repository's README and its asset provenance are the controlling attribution record.

## Not yet bundled

- The Innerscene football stadium is CC0 1.0 but remains an external runtime download in `match3d.js`.
- Anderson Rohr's 21-clip soccer mocap pack is free for personal and commercial use after its $0+ Gumroad checkout. It is not yet downloaded or integrated; the source prohibits redistributing/repackaging it as a standalone pack.
- Distinct player variants, goalkeeper-specific rig, and locally bundled crowd/ground materials remain outstanding.

## Stadium GLB

- `assets/3d/stadium/footballino-stadium.glb` — downloaded and bundled from Mint's Football Stadium model page.
- License: CC0 1.0, according to the asset page.
- Source: https://mint.gg/free-3d-models/football-stadium
- The source model is a lightly detailed 18,770-triangle stadium, not a photoreal architectural asset. It is suitable as a local stadium base/blockout, and still needs custom high-detail stands, roof/interior, PBR materials, lighting and crowd integration to meet the photoreal target.
