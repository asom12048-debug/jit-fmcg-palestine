#!/usr/bin/env bash
set -Eeuo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
if [[ "${DEPLOY_TARGET:-}" != staging ]]; then
  printf '%s\n' 'Refusing staging migration deployment: set DEPLOY_TARGET=staging explicitly.' >&2
  exit 1
fi

# Use the installed, lockfile-pinned CLI. Never download tooling during deployment.
node ./node_modules/tsx/dist/cli.mjs scripts/check-staging-delivery-signature.ts
exec bash scripts/deploy-production.sh
