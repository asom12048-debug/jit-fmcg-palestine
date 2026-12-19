#!/usr/bin/env bash
set -euo pipefail
: "${NULL_LOT_TEST_DATABASE_URL:?NULL_LOT_TEST_DATABASE_URL is required}"
node -e 'const u=new URL(process.env.NULL_LOT_TEST_DATABASE_URL); if(!["localhost","127.0.0.1","[::1]"].includes(u.hostname)||!/^\/[a-z0-9_]+_test$/i.test(u.pathname)) {console.error("Refusing non-local or non-_test database"); process.exit(2)}'
command -v psql >/dev/null
command -v pg_dump >/dev/null
command -v pg_restore >/dev/null
server_num="$(psql "$NULL_LOT_TEST_DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c 'SHOW server_version_num')"
[[ "$server_num" =~ ^[0-9]+$ ]] || { echo 'Invalid PostgreSQL server version' >&2; exit 2; }
server_major=$((server_num / 10000))
if (( server_major < 15 )); then echo "PostgreSQL 15+ required; found major $server_major" >&2; exit 2; fi
for tool in pg_dump pg_restore; do
  version="$($tool --version)"
  if [[ "$version" =~ ([0-9]+)(\.[0-9]+)? ]]; then
    major="${BASH_REMATCH[1]}"
  else
    echo "Cannot parse $tool version" >&2; exit 2
  fi
  if (( major < server_major )); then
    echo "$tool major $major is older than PostgreSQL server major $server_major" >&2; exit 2
  fi
done
echo "PASS: PostgreSQL server major $server_major; pg_dump and pg_restore compatible for rehearsal"
