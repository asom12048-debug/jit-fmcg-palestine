# NULL-lot index rollback regression plan

The opt-in test `tests/integration/null-lot-migration-rollback-postgres.test.ts` is restricted to a dedicated local `_test` PostgreSQL database (>=15) and uses a unique temporary schema, never the production tables.

## Assertions
1. A duplicate NULL-lot allocation forces the second unique index creation to fail with SQLSTATE `23505`. The surrounding transaction is rolled back, including the previously created balance index. Both original rows and quantities remain unchanged.
2. A successful two-index migration can be reversed by dropping only the two new indexes in a transaction. The fixture's stock quantity and allocation count remain unchanged.

These tests verify schema rollback and fixture data preservation only. Dropping a uniqueness guard can re-enable duplicate writes, so production rollback must also disable the new writer, verify single-writer behavior, and reconcile stock before any change. Never run this test against the intended production database. The review-only migration proposal remains separate from `prisma/migrations`.
