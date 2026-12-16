#!/usr/bin/env bash
set -euo pipefail

if [ -z "${API_URL:-}" ]; then echo "API_URL belum diisi"; exit 1; fi

rm -rf dist
mkdir -p dist
tar --exclude=./dist --exclude=./.git --exclude=./.github --exclude=./.wrangler --exclude=node_modules -cf - . | tar -xf - -C dist

for n in "" 2 3 4 5 6 7 8 9; do
  name="API${n}_URL"
  val="$(printf '%s' "${!name:-}" | tr -d '[:space:]')"
  val="${val//\\/\\\\}"; val="${val//&/\\&}"; val="${val//|/\\|}"
  sed -i "s|__${name}__|${val}|g" dist/index.html
done

(cd build && npm install --no-audit --no-fund)
node build/build-web.js dist
rm -rf dist/build dist/wrangler.jsonc dist/.assetsignore
