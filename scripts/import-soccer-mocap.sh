#!/usr/bin/env bash
set -euo pipefail
ARCHIVE="${1:-Mocap_Pack_05_Soccer.zip}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/assets/3d/mocap/source/UE5"
test -f "$ARCHIVE" || { echo "Archive not found: $ARCHIVE" >&2; exit 2; }
command -v unzip >/dev/null || { echo "unzip is required" >&2; exit 2; }
mkdir -p "$DEST"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
unzip -q "$ARCHIVE" 'mocap/UE5/*.fbx' -d "$tmp"
count="$(find "$tmp/mocap/UE5" -maxdepth 1 -type f -name '*.fbx' | wc -l | tr -d ' ')"
test "$count" = 21 || { echo "Expected 21 UE5 FBX clips, found $count" >&2; exit 3; }
for file in "$tmp"/mocap/UE5/*.fbx; do
  test "$(head -c 18 "$file")" = 'Kaydara FBX Binary' || { echo "Invalid FBX header: $file" >&2; exit 4; }
  cp "$file" "$DEST/"
done
(
  cd "$DEST"
  sha256sum *.fbx > SHA256SUMS
  printf '{"variant":"UE5 Manny","clip_count":21,"archive":"Mocap_Pack_05_Soccer.zip"}\n' > READY.json
)
echo "Imported $count UE5 Manny FBX clips into $DEST"
echo "These are source FBX files. Do not mark runtime integration complete until FBXLoader parsing, bone mapping, animation blending and 22-player browser tests pass."
