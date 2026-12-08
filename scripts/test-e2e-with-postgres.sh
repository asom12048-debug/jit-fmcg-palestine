#!/usr/bin/env sh
set -eu

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker with Compose is required to run PostgreSQL browser tests." >&2
  exit 127
fi

app_pid=""
cleanup() {
  if [ -n "$app_pid" ]; then kill "$app_pid" 2>/dev/null || true; fi
  docker compose down -v
}
trap cleanup EXIT INT TERM

docker compose up -d postgres
attempt=0
until docker compose exec -T postgres pg_isready -U postgres -d jit_fmcg >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "PostgreSQL did not become ready" >&2
    exit 1
  fi
  sleep 2
done

npm ci --prefer-offline --no-audit --no-fund
npm run db:deploy
npm run db:seed
PLAYWRIGHT_E2E=1 npm run dev -- --hostname 127.0.0.1 --port 3100 &
app_pid=$!

attempt=0
until curl -fsS http://<scrubbed-url-domain>/catalog-e2e >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "Application did not become ready" >&2
    exit 1
  fi
  sleep 2
done

RUN_DB_E2E=true PLAYWRIGHT_E2E=1 npx --yes @playwright/test@1.51.1 test tests/e2e/postgres-retailer.spec.ts
