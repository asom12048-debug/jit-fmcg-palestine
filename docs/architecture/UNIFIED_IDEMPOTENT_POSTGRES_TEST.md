# Full unified reservation integration test

`tests/integration/unified-idempotent-reservation-postgres.test.ts` calls the actual `reserveOrderUnified` orchestration through `createPrismaUnifiedTransactionRunner` and `PrismaIdempotentOrdersReservationAdapter` using a disposable PostgreSQL `_test` database. It checks successful reservation, exact replay, conflicting key, persisted fingerprint, fulfillment, allocations, stock balances and paired movements.

This suite is opt-in: set `RUN_IDEMPOTENT_RESERVATION_DB_TESTS=true` only after the reviewed `ReservationIdempotency` table migration has been applied to the dedicated test database. The test fails if the table is missing rather than claiming success. It is not a production deployment and does not switch the Orders route.

Outstanding before approval: concurrent full-flow claims and changed order-line payload tests, transaction rollback after durable claim, and release migration review. A green default CI run may skip this opt-in suite and must not be presented as proof it ran.
