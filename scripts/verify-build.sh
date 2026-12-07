#!/usr/bin/env sh
set -eu

npm ci --prefer-offline --no-audit --no-fund
npx prisma generate
npm run typecheck
npm run test:run
npm run build
