#!/usr/bin/env bash
set -Eeuo pipefail

: "${MIGRATION_DATABASE_URL:?MIGRATION_DATABASE_URL is required for deployment}"
export DATABASE_URL="${MIGRATION_DATABASE_URL}"

node scripts/validate-production-env.mjs
node scripts/migration-preflight.mjs
npm run db:generate
npm run db:check-client
npm run db:deploy
node scripts/migration-preflight.mjs

printf '%s\n' "Production migration deployment completed. Start or promote the application only after readiness succeeds."
