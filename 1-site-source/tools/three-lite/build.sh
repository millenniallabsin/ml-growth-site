#!/usr/bin/env bash
# Builds a trimmed, minified three.js (same version as the CDN fallback) into assets/vendor/three-lite.js.
set -euo pipefail
cd "$(dirname "$0")"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
cp entry.js "$TMP/entry.js"
(cd "$TMP" && npm init -y >/dev/null && npm i --silent three@0.186.0 esbuild@0.24.0 >/dev/null &&
  npx esbuild entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=three-lite.js)
cp "$TMP/three-lite.js" ../../assets/vendor/three-lite.js
echo "assets/vendor/three-lite.js: $(wc -c < ../../assets/vendor/three-lite.js) bytes, $(gzip -9c ../../assets/vendor/three-lite.js | wc -c) gzipped"
