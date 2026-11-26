#!/usr/bin/env bash
# Steps 3-6 for every raw .glb: Blender clean-up -> gltf-transform -> public/models.
# Needs: blender on PATH, node. KTX2 also needs `toktx` (KTX-Software) on PATH.
#   ./process.sh            # meshopt + webp textures (works everywhere)
#   KTX2=1 ./process.sh     # meshopt + KTX2/ETC1S textures (smaller GPU memory)
set -euo pipefail
cd "$(dirname "$0")"
OUT=../../public/models
mkdir -p out/clean "$OUT"

budget() { node -e "const a=require('./assets.json').assets.find(a=>a.name==='$1');console.log(a?a.tris+' '+a.pivot:'15000 base')"; }

for raw in out/raw/*.glb; do
  name=$(basename "$raw" .glb)
  read -r tris pivot <<<"$(budget "$name")"
  echo "== $name (≤ $tris tris, pivot $pivot)"
  blender -b -P blender_cleanup.py -- "$raw" "out/clean/$name.glb" --tris "$tris" --pivot "$pivot"
  if [[ "${KTX2:-}" == 1 ]]; then
    npx -y @gltf-transform/cli optimize "out/clean/$name.glb" "out/clean/$name.opt.glb" --compress meshopt --texture-compress false
    npx -y @gltf-transform/cli etc1s "out/clean/$name.opt.glb" "$OUT/$name.glb"
  else
    npx -y @gltf-transform/cli optimize "out/clean/$name.glb" "$OUT/$name.glb" --compress meshopt --texture-compress webp --texture-size 1024
  fi
  npx -y @gltf-transform/cli inspect "$OUT/$name.glb" | grep -iE "count|size" | head -6 || true
done

echo
echo "Now set \"file\": \"<name>.glb\" for each slot in public/models/models.json."
du -ch "$OUT"/*.glb | tail -1
