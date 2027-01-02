#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
node packages/opencities/headless/bundle.mjs
node apps/vision/Tools/grain.mjs
dest=apps/vision/OpenCities/Generated
mkdir -p "$dest"
cp .cache/headless.js "$dest/headless.js"
cat LICENSE node_modules/three/LICENSE > "$dest/EngineNotices.txt"
