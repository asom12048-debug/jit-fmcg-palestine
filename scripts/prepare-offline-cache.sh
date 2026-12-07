#!/usr/bin/env sh
set -eu

# Run this script once on a connected machine using the same OS, CPU architecture,
# Node.js major version, and npm major version as the offline target.
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CACHE_DIR="$ROOT/.npm-cache"
ARCHIVE="$ROOT/npm-cache-offline.tgz"
MANIFEST="$ROOT/npm-cache-offline.sha256"

cd "$ROOT"

command -v node >/dev/null 2>&1 || { echo "Node.js is required" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required" >&2; exit 1; }

test -f package.json || { echo "package.json is missing" >&2; exit 1; }
test -f package-lock.json || { echo "package-lock.json is missing" >&2; exit 1; }

# npm ci is intentionally used: it treats package-lock.json as frozen and installs
# the complete project dependency tree.
rm -rf node_modules "$CACHE_DIR" "$ARCHIVE" "$MANIFEST"
mkdir -p "$CACHE_DIR"

NPM_CONFIG_CACHE="$CACHE_DIR" npm ci \
  --include=dev \
  --ignore-scripts \
  --no-audit \
  --no-fund \
  --prefer-online

NPM_CONFIG_CACHE="$CACHE_DIR" npm cache verify

# Confirm that the newly populated cache is sufficient before packaging it.
rm -rf node_modules
NPM_CONFIG_CACHE="$CACHE_DIR" npm ci \
  --offline \
  --include=dev \
  --ignore-scripts \
  --no-audit \
  --no-fund

# Verify the executables and modules needed by this project before export.
test -x node_modules/.bin/tsc
test -x node_modules/.bin/next
test -x node_modules/.bin/vitest
test -f node_modules/prisma/build/index.js
node -e "require.resolve('prisma/config'); require.resolve('next/package.json'); require.resolve('vitest/package.json')"

rm -rf node_modules
tar -czf "$ARCHIVE" .npm-cache
sha256sum npm-cache-offline.tgz package.json package-lock.json > "$MANIFEST"

echo "Offline dependency cache prepared and verified:"
echo "  $ARCHIVE"
echo "  $MANIFEST"
echo "Transfer those files with package.json, package-lock.json, and scripts/install-offline.sh."
