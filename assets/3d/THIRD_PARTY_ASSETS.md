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

- The higher-detail Innerscene football stadium (CC0 1.0, 11 MB, approximately 42,000-seat two-tier bowl) is being fetched by `.github/workflows/asset-bootstrap.yml` to replace the earlier low-detail stadium blockout. It is not considered installed until that workflow commits and validates the GLB.
- Anderson Rohr's 21-clip soccer mocap pack is free for personal and commercial use after its $0+ Gumroad checkout. It is not yet downloaded or integrated; the source prohibits redistributing/repackaging it as a standalone pack.
- Distinct player variants, goalkeeper-specific rig, and locally bundled crowd/ground materials remain outstanding.

## Stadium GLB

- `assets/3d/stadium/footballino-stadium.glb` — downloaded and bundled from Mint's Football Stadium model page.
- License: CC0 1.0, according to the asset page.
- Source: https://mint.gg/free-3d-models/football-stadium
- The source model is a lightly detailed 18,770-triangle stadium, not a photoreal architectural asset. It is suitable as a local stadium base/blockout, and still needs custom high-detail stands, roof/interior, PBR materials, lighting and crowd integration to meet the photoreal target.


## Character appearance update
The 3D player instancing path now applies small deterministic per-player physique differences (height, width and depth) to each rigged model instance, keyed by jersey number and team. This creates variation without claiming unique photogrammetry or independently sculpted faces. The procedural 22-player fallback already has additional body, skin, hair and face variations.

## Detailed stadium architecture kit

- `assets/3d/stadium/footballino-stadium-detail.glb` — bundled from the Live Stadium Venue Kit, 233,968 triangles, 813 meshes, 31 materials and 45 textures (maximum 2048 px).
- License: CC0 1.0, according to the source page.
- Source: https://3d.freegameui.net/en/models/live-stadium-venue-kit
- SHA-256: recorded in `assets/3d/stadium/footballino-stadium-detail.sha256`.
- Integration: optional desktop-only architectural dressing around the football-specific stadium. It is a generic dome/venue kit, not a bespoke football stadium and not a substitute for testing its fit, visibility and performance on target devices.
