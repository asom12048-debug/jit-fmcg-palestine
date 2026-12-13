#!/usr/bin/env sh
set -eu

for command in docker curl node npm; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "$command is required to run PostgreSQL browser tests." >&2
    exit 127
  fi
done

docker compose version >/dev/null 2>&1 || {
  echo "Docker Compose is required to run PostgreSQL browser tests." >&2
  exit 127
}

if [ ! -x node_modules/.bin/playwright ]; then
  echo "Playwright is not installed locally. Run npm ci and npm run test:e2e:install first." >&2
  exit 127
fi

project_name="jit-fmcg-e2e-${GITHUB_RUN_ID:-$$}-${GITHUB_RUN_ATTEMPT:-1}"
compose_file="docker-compose.e2e.yml"
app_host="127.0.0.1"
app_port="3100"
# The canonical origin is metadata only; browser requests stay on the local app.
canonical_origin="$(node -p 'new URL("https:catalog.example.test").origin')"
# Isolated test-only secret. It is scoped to this disposable local harness and is
# supplied explicitly so fail-closed credential versioning can create sessions.
e2e_auth_secret="e2e-local-auth-secret-not-for-production-2026"
app_pid=""

compose() {
  docker compose -p "$project_name" -f "$compose_file" "$@"
}

cleanup() {
  if [ -n "$app_pid" ]; then
    kill "$app_pid" 2>/dev/null || true
    wait "$app_pid" 2>/dev/null || true
  fi
  compose down --volumes --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

compose up -d postgres-e2e
attempt=0
until compose exec -T postgres-e2e pg_isready -U postgres -d jit_fmcg_e2e >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "Isolated PostgreSQL test database did not become ready." >&2
    exit 1
  fi
  sleep 2
done

postgres_port="$(compose port postgres-e2e 5432 | sed -E 's/.*:([0-9]+)$/\1/' | tail -n 1)"
case "$postgres_port" in
  ''|*[!0-9]*)
    echo "Could not determine the isolated PostgreSQL host port." >&2
    exit 1
    ;;
esac
database_url="postgresql://postgres:postgres@127.0.0.1:${postgres_port}/jit_fmcg_e2e?schema=public"

DATABASE_URL="$database_url" node --input-type=module -e '
  const url = new URL(process.env.DATABASE_URL);
  const localHosts = new Set(["127.0.0.1", "localhost", "::1"]);
  const database = url.pathname.replace(/^\//, "");
  if (url.protocol !== "postgresql:" || !localHosts.has(url.hostname) || database !== "jit_fmcg_e2e") {
    console.error("Refusing to run: DATABASE_URL must target local jit_fmcg_e2e only.");
    process.exit(1);
  }
'

DATABASE_URL="$database_url" npm run db:deploy
DATABASE_URL="$database_url" ALLOW_DEMO_SEED=true DEMO_SEED_PASSWORD="ci-e2e-demo-password" npm run db:seed
DATABASE_URL="$database_url" PUBLIC_SITE_URL="$canonical_origin" AUTH_SECRET="$e2e_auth_secret" AUTH_TRUST_HOST=true PLAYWRIGHT_E2E=1 npm run dev -- --hostname "$app_host" --port "$app_port" &
app_pid=$!

attempt=0
until curl --proto http --fail --silent --output /dev/null --max-time 5 "$app_host:$app_port/catalog-e2e"; do
  if ! kill -0 "$app_pid" 2>/dev/null; then
    echo "Application exited before becoming ready." >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "Application did not become ready." >&2
    exit 1
  fi
  sleep 2
done

DATABASE_URL="$database_url" PUBLIC_SITE_URL="$canonical_origin" AUTH_SECRET="$e2e_auth_secret" AUTH_TRUST_HOST=true RUN_DB_E2E=true PLAYWRIGHT_E2E=1 \
  node_modules/.bin/playwright test tests/e2e/product-sitemap.spec.ts tests/e2e/postgres-retailer.spec.ts --workers=1
