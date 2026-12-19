# Isolated NULL-lot backup/restore regression

Run `bash scripts/test-null-lot-backup-restore.sh` with `NULL_LOT_TEST_DATABASE_URL` pointing to a **local disposable database ending in `_test`**. The script creates a unique schema, inserts synthetic stock and allocation fixtures, creates NULLS NOT DISTINCT unique indexes, makes a custom-format pg_dump, drops **only its own schema**, restores with pg_restore, checks row counts and inventory/reserved/picked totals, validates both unique indexes, and asserts duplicate NULL-lot insertion is rejected without changing totals. A trap removes the temporary archive and isolated schema.

This is a synthetic fixture restore test, **not** a restored production-like backup rehearsal. It must never receive production credentials. A real production-like restore and manual owner approval remain release blockers for #107.
