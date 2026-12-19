# Opt-in persisted reservation idempotency adapter

`PrismaIdempotentOrdersReservationAdapter` now wires the canonical fingerprint to the reservation flow: read-only replay verification in `findExisting`, durable claim immediately before fulfillment creation, and completion after ledger reconciliation, all inside the injected Serializable transaction. Insufficient-stock returns create no claim. Legacy fulfillments lacking trusted identity fail closed. The existing production Orders route and default Prisma adapter are unchanged.

## Before enabling
- Approve and apply the `ReservationIdempotency` table migration in a separate reviewed change.
- Run a disposable PostgreSQL end-to-end test for concurrent same-key requests and conflicting payloads; inspect transaction serialization and uniqueness errors. No claim of completed concurrency verification is made here.
- Review migration/backfill behavior for existing Orders and verify replay ledger reconciliation.
- Keep a single production writer and a rollback switch. No automatic cutover or migration is included.
