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

- The nine active stadium tiers now use seven distinct bundled GLB venues and two separately generated Three.js stadiums. Level 1 uses the small football stadium; level 2 the existing Football Stadium; level 3 the low-poly football stadium; level 4 the Soccer Stadium; level 5 the 3DAssets club-ground scene; level 6 the domed sports stadium; level 7 a custom oval football stadium; level 8 the detailed 3D FreeGameUI venue kit; and level 9 a custom elite football stadium. A fifth newly downloaded American-football arena GLB is kept as an alternate asset, not used as a football tier.
- Anderson Rohr's 21-clip soccer motion-capture pack is free for personal and commercial use at $0+ through Gumroad. The user confirms receiving the archive externally, but the ZIP bytes are not present in this repository. It has not been imported, inspected, retargeted or runtime-validated; do not label it as integrated. The source prohibits redistributing/repackaging it as a standalone pack.
- The 167-clip paid pack has not been purchased. No paid motion pack or Mint-generated model was purchased.
- The current match characters remain rigged CC0 prototypes, not photoreal scans; distinct team kits, a dedicated goalkeeper rig and fully retargeted soccer mocap are still outstanding.

## Stadium GLB

Five additional CC0 stadium GLBs are bundled under `assets/3d/stadium/tiers/`: small football (19,628 triangles), low-poly football (19,762), soccer (19,188), domed sports (19,664), and American football arena (19,120). All are static GLBs with embedded textures from Mint's CC0 stadium collection. The American-football model is retained as an alternate, not assigned to a soccer tier.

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
- Integration: a detailed generic venue kit from the 3D FreeGameUI Live Stadium Venue Kit. It is a generic dome/venue kit, not a bespoke football stadium; level 8 uses it as its own venue. It requires performance testing on target devices.
