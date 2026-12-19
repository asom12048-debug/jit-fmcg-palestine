#!/usr/bin/env bash
set -euo pipefail
# Dependency stubs only: no database connection or schema changes.
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cat > "$work/psql" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "${TEST_SERVER_VERSION:?}"
EOF
cat > "$work/pg_dump" <<'EOF'
#!/usr/bin/env bash
printf 'pg_dump (PostgreSQL) %s\n' "${TEST_DUMP_VERSION:?}"
EOF
cat > "$work/pg_restore" <<'EOF'
#!/usr/bin/env bash
printf 'pg_restore (PostgreSQL) %s\n' "${TEST_RESTORE_VERSION:?}"
EOF
chmod +x "$work/psql" "$work/pg_dump" "$work/pg_restore"
export PATH="$work:$PATH"
export NULL_LOT_TEST_DATABASE_URL='postgresql://localhost/zawada_null_lot_test'
run_case() {
  local label="$1" expected="$2" server="$3" dump="$4" restore="$5"
  export TEST_SERVER_VERSION="$server" TEST_DUMP_VERSION="$dump" TEST_RESTORE_VERSION="$restore"
  local output status
  set +e
  output="$(bash "$root/scripts/check-null-lot-postgres-version.sh" 2>&1)"
  status=$?
  set -e
  if [[ "$expected" == pass && "$status" -ne 0 ]] || [[ "$expected" == fail && "$status" -eq 0 ]]; then
    printf 'FAIL %s (exit %s): %s\n' "$label" "$status" "$output" >&2
    exit 1
  fi
  printf 'PASS %s\n' "$label"
}
run_case 'PostgreSQL 14 unsupported' fail 140012 16.2 16.2
run_case 'PostgreSQL 13 unsupported' fail 130020 16.2 16.2
run_case 'PostgreSQL 15 supported' pass 150015 15.6 15.6
run_case 'PostgreSQL 16 supported' pass 160004 16.4 16.4
run_case 'PostgreSQL 17 with matching clients' pass 170004 17.4 17.4
run_case 'PostgreSQL 18 with matching clients' pass 180002 18.2 18.2
run_case 'PostgreSQL 19 with matching clients' pass 190000 19.0 19.0
run_case 'newer backup clients with PostgreSQL 16' pass 160004 17.4 17.4
run_case 'newer pg_dump with matching pg_restore' pass 170004 18.1 17.4
run_case 'newer pg_restore with matching pg_dump' pass 170004 17.4 18.1
run_case 'PostgreSQL 17 rejects older dump client' fail 170004 16.4 17.4
run_case 'PostgreSQL 18 rejects older restore client' fail 180002 18.2 17.4
run_case 'PostgreSQL 19 rejects older dump client' fail 190000 18.2 19.0
run_case 'older pg_dump rejected' fail 160004 15.9 16.4
run_case 'older pg_restore rejected' fail 160004 16.4 15.9
run_case 'invalid server version rejected' fail invalid 16.4 16.4
run_case 'invalid dump version rejected' fail 160004 unknown 16.4
run_case 'invalid restore version rejected' fail 160004 16.4 unknown
# Ensure the guard refuses an accidental production target even with valid stubs.
export NULL_LOT_TEST_DATABASE_URL='postgresql://production.example.com/zawada'
set +e
bash "$root/scripts/check-null-lot-postgres-version.sh" >/dev/null 2>&1
status=$?
set -e
if [[ "$status" -eq 0 ]]; then echo 'FAIL: production URL accepted' >&2; exit 1; fi
echo 'PASS production target rejected'
