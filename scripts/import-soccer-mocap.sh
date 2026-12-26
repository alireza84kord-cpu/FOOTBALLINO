#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="${1:-Mocap_Pack_05_Soccer.zip}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/assets/3d/mocap/source/UE5"
MANIFEST="$ROOT/assets/3d/mocap/UE5_MANIFEST.json"

test -f "$ARCHIVE" || { echo "Archive not found: $ARCHIVE" >&2; exit 2; }
test -f "$MANIFEST" || { echo "UE5 manifest not found: $MANIFEST" >&2; exit 2; }
command -v python3 >/dev/null || { echo "python3 is required" >&2; exit 2; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Extract, validate and hash every expected UE5 Manny clip before publishing READY.json.
python3 - "$ARCHIVE" "$MANIFEST" "$DEST" "$TMP" <<'PY'
import hashlib, json, os, pathlib, shutil, sys, zipfile

archive, manifest_path, dest, tmp = sys.argv[1:]
manifest = json.loads(pathlib.Path(manifest_path).read_text(encoding="utf-8"))
clips = manifest.get("clips", [])
if len(clips) != 21:
    raise SystemExit(f"Manifest must contain 21 clips; found {len(clips)}")

os.makedirs(dest, exist_ok=True)
with zipfile.ZipFile(archive) as z:
    bad = z.testzip()
    if bad:
        raise SystemExit(f"ZIP CRC failure: {bad}")
    staged = []
    for item in clips:
        source = item["file"]
        name = pathlib.PurePosixPath(source).name
        try:
            data = z.read(source)
        except KeyError:
            raise SystemExit(f"Missing archive member: {source}")
        if len(data) != int(item["size_bytes"]):
            raise SystemExit(f"Size mismatch: {name}")
        if not data.startswith(b"Kaydara FBX Binary"):
            raise SystemExit(f"Invalid binary FBX header: {name}")
        digest = hashlib.sha256(data).hexdigest()
        if digest.lower() != item["sha256"].lower():
            raise SystemExit(f"SHA-256 mismatch: {name}")
        target = pathlib.Path(tmp) / name
        target.write_bytes(data)
        staged.append((name, digest, len(data), target))

# Only replace destination after all 21 source clips have passed validation.
for name, _, _, source in staged:
    shutil.copy2(source, pathlib.Path(dest) / name)
with open(pathlib.Path(dest) / "SHA256SUMS", "w", encoding="utf-8") as f:
    for name, digest, _, _ in staged:
        f.write(f"{digest}  {name}\n")
ready = {
    "variant": "UE5 Manny",
    "clip_count": len(staged),
    "expected_clip_count": 21,
    "archive": pathlib.Path(archive).name,
    "verified_against_manifest": True,
    "ready": True
}
(pathlib.Path(dest) / "READY.json").write_text(
    json.dumps(ready, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(f"Validated and imported {len(staged)} UE5 Manny FBX clips ({sum(x[2] for x in staged):,} bytes).")
PY

echo "Imported to: $DEST"
echo "Next: commit assets/3d/mocap/source/UE5 and run the Footballino checks workflow."
