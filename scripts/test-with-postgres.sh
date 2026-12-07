#!/usr/bin/env sh
set -eu

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker with Compose is required to run PostgreSQL integration tests." >&2
  exit 127
fi

cleanup() {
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
RUN_DB_TESTS=true npm test
