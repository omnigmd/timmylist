#!/bin/sh
# Rebuilds functions/_lib/card.js (the profile-card renderer: satori + resvg + Poppins, bundled).
# Only needed when the card's design in tools/og/card.src.js changes. Run from the repo root:  sh tools/og/build.sh
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund
cp node_modules/@resvg/resvg-wasm/index_bg.wasm ../../functions/_lib/resvg.wasm
cp node_modules/yoga-wasm-web/dist/yoga.wasm ../../functions/_lib/yoga.wasm
cp card.src.js src_card.js
npx esbuild src_card.js --bundle --minify --format=esm --platform=neutral --main-fields=module,main --external:./resvg.wasm --external:./yoga.wasm --loader:.woff=binary --outfile=../../functions/_lib/card.js
rm src_card.js
