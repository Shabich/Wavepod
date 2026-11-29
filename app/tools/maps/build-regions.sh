#!/usr/bin/env bash
# Builds the offline map files (one per department) and publishes them as
# assets of the GitHub release the app downloads from (MAPS_RELEASE in
# src/maps/regions.ts).
#
#   tools/maps/build-regions.sh              extract only (into tools/maps/out)
#   tools/maps/build-regions.sh 74 38        only these department codes
#   tools/maps/build-regions.sh --upload     extract, then upload to the release
#
# Needs: pmtiles (brew install pmtiles), gh (logged in, for --upload), python3.
# Extracts are read from the latest Protomaps daily build with HTTP range
# requests: only the department's bytes are downloaded, not the planet.
set -euo pipefail

cd "$(dirname "$0")/../.."
TAG=maps-v1
MAXZOOM=13 # keep in sync with MAPS_MAXZOOM
OUT=tools/maps/out
UPLOAD=0
CODES=()
for a in "$@"; do
  if [ "$a" = "--upload" ]; then UPLOAD=1; else CODES+=("$a"); fi
done

command -v pmtiles >/dev/null || { echo "pmtiles missing: brew install pmtiles"; exit 1; }
mkdir -p "$OUT"

BUILD=$(curl -sf https://build-metadata.protomaps.dev/builds.json |
  python3 -c 'import json,sys; print(json.load(sys.stdin)[-1]["key"])')
SRC="https://build.protomaps.com/$BUILD"
echo "Source: $SRC (maxzoom $MAXZOOM)"

# Department list: "id w,s,e,n code" per line.
python3 - "${CODES[@]+"${CODES[@]}"}" > "$OUT/list.txt" <<'EOF'
import json, sys
want = {c.upper() for c in sys.argv[1:]}
for r in json.load(open('src/maps/departements.json')):
    if not want or r['code'].upper() in want:
        print(r['id'], ','.join(map(str, r['bbox'])), r['code'])
EOF

while read -r id bbox code; do
  f="$OUT/$id.pmtiles"
  if [ -s "$f" ]; then echo "= $code $id (already built)"; continue; fi
  echo "+ $code $id"
  pmtiles extract "$SRC" "$f.tmp" --bbox="$bbox" --maxzoom="$MAXZOOM" >/dev/null
  mv "$f.tmp" "$f"
done < "$OUT/list.txt"

# Glyphs (Noto Sans, SIL OFL) from protomaps/basemaps-assets, flat asset names.
for stack in "Noto Sans Regular" "Noto Sans Medium" "Noto Sans Italic"; do
  for range in 0-255 256-511 512-767 768-1023 1024-1279 8192-8447; do
    f="$OUT/font-${stack// /-}-$range.pbf"
    [ -s "$f" ] || curl -sfL -o "$f" \
      "https://raw.githubusercontent.com/protomaps/basemaps-assets/main/fonts/${stack// /%20}/$range.pbf"
  done
done

# Sizes shown in the app before download.
python3 - <<'EOF'
import json, os
out = 'tools/maps/out'
sizes = {}
for r in json.load(open('src/maps/departements.json')):
    p = os.path.join(out, r['id'] + '.pmtiles')
    if os.path.exists(p):
        sizes[r['id']] = os.path.getsize(p)
json.dump(sizes, open('src/maps/sizes.json', 'w'), indent=1, sort_keys=True)
v = sizes.values()
if v:
    print(f"{len(v)} regions, {sum(v) / 1e9:.2f} GB total, "
          f"min {min(v) / 1e6:.0f} MB, max {max(v) / 1e6:.0f} MB")
EOF

if [ "$UPLOAD" = 1 ]; then
  gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" \
    --title "Cartes hors ligne ($BUILD)" \
    --notes "Extraits OpenStreetMap par département (zoom max $MAXZOOM), construits depuis Protomaps $BUILD. Données © OpenStreetMap contributors, licence ODbL. Polices Noto Sans, licence SIL OFL."
  gh release upload "$TAG" "$OUT"/*.pmtiles "$OUT"/font-*.pbf --clobber
fi
