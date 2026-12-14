#!/usr/bin/env bash
set -Eeuo pipefail

EXPECTED_BRANCH="${EXPECTED_BRANCH:-feature/security-contract-hardening}"
RUN_E2E="${RUN_E2E:-1}"
RUN_DOCKER_BUILD="${RUN_DOCKER_BUILD:-1}"
REQUIRE_GITLEAKS="${REQUIRE_GITLEAKS:-0}"
PREMERGE_SMOKE="${PREMERGE_SMOKE:-0}"
APP_PORT="${PORT:-3000}"
BASE_URL="http:"'//127.0.0.1:'"${APP_PORT}"
POSTGRES_SERVICE="postgres"
APP_PID=""
TMP_DIR=""
VERIFIED_BRANCH=""
VERIFIED_SHA=""

log() { printf '\n[premerge] %s\n' "$*"; }
fail() { printf '\n[premerge] ERROR: %s\n' "$*" >&2; exit 1; }

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  if [[ -n "${APP_PID}" ]] && kill -0 "${APP_PID}" 2>/dev/null; then
    kill "${APP_PID}" 2>/dev/null || true
    wait "${APP_PID}" 2>/dev/null || true
  fi
  if [[ ${status} -ne 0 && -n "${TMP_DIR}" && -f "${TMP_DIR}/app.log" ]]; then
    printf '\n[premerge] Application log (failure):\n' >&2
    tail -n 200 "${TMP_DIR}/app.log" >&2 || true
  fi
  [[ -z "${TMP_DIR}" ]] || rm -rf "${TMP_DIR}"
  exit "${status}"
}
trap cleanup EXIT INT TERM

for tool in git node npm docker curl; do
  command -v "${tool}" >/dev/null 2>&1 || fail "Required tool not found: ${tool}"
done

git rev-parse --is-inside-work-tree >/dev/null 2>&1 || fail "Run this command inside the Git repository."
REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "${REPO_ROOT}"

VERIFIED_BRANCH="$(git branch --show-current)"
[[ -n "${VERIFIED_BRANCH}" ]] || fail "Detached HEAD is not supported."
[[ "${VERIFIED_BRANCH}" == "${EXPECTED_BRANCH}" ]] || fail "Expected branch '${EXPECTED_BRANCH}', found '${VERIFIED_BRANCH}'."
[[ -z "$(git status --porcelain)" ]] || fail "Working tree must be clean before verification."
VERIFIED_SHA="$(git rev-parse HEAD)"
log "Verifying branch ${VERIFIED_BRANCH} at ${VERIFIED_SHA}"

log "Fetching origin and checking base freshness"
git fetch origin --prune
git rev-parse --verify origin/main >/dev/null 2>&1 || fail "origin/main is unavailable after fetch."
BEHIND_COUNT="$(git rev-list --count HEAD..origin/main)"
[[ "${BEHIND_COUNT}" == "0" ]] || fail "Branch is behind origin/main by ${BEHIND_COUNT} commit(s)."

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[[ "${NODE_MAJOR}" == "22" ]] || fail "Node.js 22 is required; found $(node --version)."

if [[ "${PREMERGE_SMOKE}" == "1" ]]; then
  log "Smoke mode verified tools, repository state, branch, origin/main freshness, and Node.js 22."
  log "Verified branch ${VERIFIED_BRANCH} at ${VERIFIED_SHA}"
  log "SUCCESS: pre-merge smoke check passed."
  exit 0
fi

export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:5432/jit_fmcg?schema=public}"
export AUTH_SECRET="${AUTH_SECRET:-premerge-local-only-secret-change-me}"
export AUTH_TRUST_HOST="${AUTH_TRUST_HOST:-true}"

log "Installing dependencies"
npm ci --prefer-offline --no-audit --no-fund

log "Starting PostgreSQL service '${POSTGRES_SERVICE}'"
docker compose up -d "${POSTGRES_SERVICE}"
for attempt in $(seq 1 60); do
  if docker compose exec -T "${POSTGRES_SERVICE}" pg_isready -U postgres -d jit_fmcg >/dev/null 2>&1; then
    break
  fi
  [[ "${attempt}" -lt 60 ]] || fail "PostgreSQL did not become ready within 120 seconds."
  sleep 2
done

log "Generating, validating, and deploying the database client"
npm run db:generate
npm run db:check-client
npm run db:deploy
npm run typecheck

log "Running targeted contract and response tests"
npx vitest run tests/api-contracts.test.ts tests/api-response.test.ts

log "Running complete automated verification"
npm run test:run
npm run test:coverage
npm run test:db
npm run build

if [[ "${RUN_E2E}" == "1" ]]; then
  log "Installing Playwright Chromium and running end-to-end tests"
  npm run test:e2e:install
  npm run test:e2e
else
  log "Skipping Playwright because RUN_E2E=${RUN_E2E}"
fi

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/jit-premerge.XXXXXX")"
log "Starting the production server; log: ${TMP_DIR}/app.log"
PORT="${APP_PORT}" npm run start >"${TMP_DIR}/app.log" 2>&1 &
APP_PID=$!
for attempt in $(seq 1 60); do
  if curl --silent --show-error --fail --max-time 5 "${BASE_URL}/api/health" >"${TMP_DIR}/health.json"; then
    break
  fi
  kill -0 "${APP_PID}" 2>/dev/null || fail "Production server exited before becoming healthy."
  [[ "${attempt}" -lt 60 ]] || fail "Production server did not become healthy within 120 seconds."
  sleep 2
done

log "Checking security headers on /login"
curl --silent --show-error --dump-header "${TMP_DIR}/login.headers" --output /dev/null --max-time 10 "${BASE_URL}/login"
for header in content-security-policy x-content-type-options referrer-policy permissions-policy x-frame-options cross-origin-opener-policy cross-origin-resource-policy; do
  grep -Eiq "^${header}:" "${TMP_DIR}/login.headers" || fail "Missing security header on /login: ${header}"
done

log "Checking unauthenticated /api/orders response"
ORDERS_STATUS="$(curl --silent --show-error --max-time 10 --output "${TMP_DIR}/orders.json" --write-out '%{http_code}' "${BASE_URL}/api/orders")"
[[ "${ORDERS_STATUS}" == "401" ]] || fail "Expected /api/orders to return 401, got ${ORDERS_STATUS}."
node - "${TMP_DIR}/orders.json" <<'NODE'
const fs = require('node:fs');
const file = process.argv[2];
const raw = fs.readFileSync(file, 'utf8');
let value;
try { value = JSON.parse(raw); } catch { console.error('The /api/orders response is not JSON.'); process.exit(1); }
if (value?.ok !== false) { console.error('The /api/orders JSON response must contain "ok": false.'); process.exit(1); }
NODE

kill "${APP_PID}"
wait "${APP_PID}" 2>/dev/null || true
APP_PID=""

if [[ "${RUN_DOCKER_BUILD}" == "1" ]]; then
  log "Building and inspecting the production Docker image"
  docker build --tag jit-fmcg-palestine:premerge .
  docker image inspect jit-fmcg-palestine:premerge >/dev/null
else
  log "Skipping Docker image build because RUN_DOCKER_BUILD=${RUN_DOCKER_BUILD}"
fi

if command -v gitleaks >/dev/null 2>&1; then
  log "Running local Gitleaks scans"
  gitleaks detect --source . --no-banner --redact
  gitleaks git --log-opts="origin/main..HEAD" --redact
elif [[ "${REQUIRE_GITLEAKS}" == "1" ]]; then
  fail "Gitleaks is required by REQUIRE_GITLEAKS=1 but is not installed."
else
  log "WARNING: Gitleaks is not installed; continuing because CI enforces secret scanning."
fi

[[ -z "$(git status --porcelain --untracked-files=no)" ]] || fail "Verification changed tracked files; inspect 'git status' before continuing."
[[ "$(git branch --show-current)" == "${VERIFIED_BRANCH}" ]] || fail "The current branch changed during verification."
[[ "$(git rev-parse HEAD)" == "${VERIFIED_SHA}" ]] || fail "HEAD changed during verification."

log "Verified branch ${VERIFIED_BRANCH} at ${VERIFIED_SHA}"
log "SUCCESS: all enabled pre-merge checks passed."
