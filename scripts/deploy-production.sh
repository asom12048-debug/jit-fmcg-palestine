#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL is required for runtime validation}"
: "${MIGRATION_DATABASE_URL:?MIGRATION_DATABASE_URL is required for deployment}"

node scripts/validate-production-env.mjs
node scripts/migration-preflight.mjs
npm run db:generate
npm run db:check-client
DATABASE_URL="${MIGRATION_DATABASE_URL}" npm run db:deploy
node scripts/migration-preflight.mjs

printf '%s\n' "Production migration deployment completed. Start or promote the application only after readiness succeeds."
