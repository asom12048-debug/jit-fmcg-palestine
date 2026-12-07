#!/usr/bin/env sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CACHE_DIR="$ROOT/.npm-cache"
ARCHIVE="$ROOT/npm-cache-offline.tgz"
MANIFEST="$ROOT/npm-cache-offline.sha256"

cd "$ROOT"

command -v node >/dev/null 2>&1 || { echo "Node.js is required" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required" >&2; exit 1; }

test -f package.json || { echo "package.json is missing" >&2; exit 1; }
test -f package-lock.json || { echo "package-lock.json is missing" >&2; exit 1; }

if [ -f "$MANIFEST" ]; then
  sha256sum -c "$MANIFEST"
fi

if [ ! -d "$CACHE_DIR/_cacache" ]; then
  test -f "$ARCHIVE" || {
    echo "Neither .npm-cache nor npm-cache-offline.tgz is available" >&2
    exit 1
  }
  tar -xzf "$ARCHIVE"
fi

NPM_CONFIG_CACHE="$CACHE_DIR" npm cache verify
rm -rf node_modules
NPM_CONFIG_CACHE="$CACHE_DIR" npm ci \
  --offline \
  --include=dev \
  --ignore-scripts \
  --no-audit \
  --no-fund

# Fail immediately if the offline cache produced an incomplete installation.
test -x node_modules/.bin/tsc
test -x node_modules/.bin/next
test -x node_modules/.bin/vitest
test -f node_modules/prisma/build/index.js
node -e "require.resolve('prisma/config'); require.resolve('next/package.json'); require.resolve('vitest/package.json')"

echo "Offline dependencies installed successfully."
echo "Lifecycle scripts were intentionally skipped."
echo "Next: npm run db:generate"
