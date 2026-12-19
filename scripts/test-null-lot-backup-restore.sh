#!/usr/bin/env bash
set -euo pipefail

# Destructive only within a uniquely named schema on a dedicated local _test database.
: "${NULL_LOT_TEST_DATABASE_URL:?Dedicated NULL_LOT_TEST_DATABASE_URL is required}"
node -e 'const u=new URL(process.env.NULL_LOT_TEST_DATABASE_URL); if(!["localhost","127.0.0.1","[::1]"].includes(u.hostname)||!/^\/[a-z0-9_]+_test$/i.test(u.pathname)) process.exit(1)' || { echo 'Refusing non-local or non-_test database' >&2; exit 2; }
command -v pg_dump >/dev/null
command -v pg_restore >/dev/null
command -v psql >/dev/null
schema="null_lot_restore_$(node -e 'process.stdout.write(require("node:crypto").randomBytes(8).toString("hex"))')"
backup="$(mktemp)"
cleanup() {
  psql "$NULL_LOT_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA IF EXISTS \"$schema\" CASCADE" >/dev/null || true
  rm -f "$backup"
}
trap cleanup EXIT

psql "$NULL_LOT_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 <<SQL
CREATE SCHEMA "$schema";
CREATE TABLE "$schema".balance (id text PRIMARY KEY, location_id text NOT NULL, product_id text NOT NULL, lot_id text, bucket text NOT NULL, quantity integer NOT NULL);
CREATE TABLE "$schema".allocation (id text PRIMARY KEY, fulfillment_id text NOT NULL, order_item_id text NOT NULL, location_id text NOT NULL, lot_id text, reserved_quantity integer NOT NULL, picked_quantity integer NOT NULL);
INSERT INTO "$schema".balance VALUES ('b1','loc','prod',NULL,'AVAILABLE',7),('b2','loc','prod','lot-1','AVAILABLE',3);
INSERT INTO "$schema".allocation VALUES ('a1','ful','item','loc',NULL,4,2);
CREATE UNIQUE INDEX balance_null_guard ON "$schema".balance (location_id,product_id,lot_id,bucket) NULLS NOT DISTINCT;
CREATE UNIQUE INDEX allocation_null_guard ON "$schema".allocation (fulfillment_id,order_item_id,location_id,lot_id) NULLS NOT DISTINCT;
SQL

before="$(psql "$NULL_LOT_TEST_DATABASE_URL" -Atqc "SELECT (SELECT COUNT(*) FROM \"$schema\".balance)||':'||(SELECT SUM(quantity) FROM \"$schema\".balance)||':'||(SELECT COUNT(*) FROM \"$schema\".allocation)||':'||(SELECT SUM(reserved_quantity) FROM \"$schema\".allocation)||':'||(SELECT SUM(picked_quantity) FROM \"$schema\".allocation)")"
pg_dump --format=custom --no-owner --no-acl --schema="$schema" --file="$backup" "$NULL_LOT_TEST_DATABASE_URL"
# Verify that the archive exists before dropping the disposable fixture.
test -s "$backup"
psql "$NULL_LOT_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP SCHEMA \"$schema\" CASCADE" >/dev/null
pg_restore --exit-on-error --no-owner --no-acl --dbname="$NULL_LOT_TEST_DATABASE_URL" "$backup"
after="$(psql "$NULL_LOT_TEST_DATABASE_URL" -Atqc "SELECT (SELECT COUNT(*) FROM \"$schema\".balance)||':'||(SELECT SUM(quantity) FROM \"$schema\".balance)||':'||(SELECT COUNT(*) FROM \"$schema\".allocation)||':'||(SELECT SUM(reserved_quantity) FROM \"$schema\".allocation)||':'||(SELECT SUM(picked_quantity) FROM \"$schema\".allocation)")"
test "$before" = "$after" || { echo 'Restored inventory totals differ from backup' >&2; exit 1; }
indexes="$(psql "$NULL_LOT_TEST_DATABASE_URL" -Atqc "SELECT COUNT(*) FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='$schema' AND i.relname IN ('balance_null_guard','allocation_null_guard') AND x.indisunique AND x.indnullsnotdistinct AND x.indisvalid")"
test "$indexes" = 2 || { echo 'Restored uniqueness indexes invalid or missing' >&2; exit 1; }
# A restored NULL-lot uniqueness guard must reject a duplicate without changing existing data.
set +e
psql "$NULL_LOT_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "INSERT INTO \"$schema\".balance VALUES ('duplicate','loc','prod',NULL,'AVAILABLE',99)" >/dev/null 2>&1
result=$?
set -e
test "$result" -ne 0 || { echo 'Restored index accepted a duplicate' >&2; exit 1; }
final="$(psql "$NULL_LOT_TEST_DATABASE_URL" -Atqc "SELECT (SELECT COUNT(*) FROM \"$schema\".balance)||':'||(SELECT SUM(quantity) FROM \"$schema\".balance)||':'||(SELECT COUNT(*) FROM \"$schema\".allocation)||':'||(SELECT SUM(reserved_quantity) FROM \"$schema\".allocation)||':'||(SELECT SUM(picked_quantity) FROM \"$schema\".allocation)")"
test "$final" = "$before" || { echo 'Duplicate rejection changed restored inventory' >&2; exit 1; }
echo 'PASS: isolated backup restore preserved inventory totals, allocations and both NULL-lot unique indexes'
