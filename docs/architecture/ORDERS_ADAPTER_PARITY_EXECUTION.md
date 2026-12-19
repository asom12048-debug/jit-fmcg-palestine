# Unified Prisma Orders adapter: execution and parity gates

The transaction-scoped `PrismaOrdersReservationAdapter` now implements all six `UnifiedReservationTransaction` methods. It uses the supplied Prisma transaction client and never opens a nested transaction. It is **not** connected to the production Orders route. The existing route remains the only production writer.

The adapter mirrors existing FEFO allocation planning, AVAILABLE-to-RESERVED transfers, fulfillment allocations and paired movement writes. It rejects invalid states, conflicting replay keys, missing stock and reconciliation mismatches. `createPrismaUnifiedTransactionRunner` supplies the Serializable transaction with bounded P2034 retries.

**Not yet parity-approved:** full database fixture comparisons against the existing Orders route, injected failures after every write, multi-location split behavior, concurrent replays with different payloads and nullable-lot duplicate checks must pass on disposable PostgreSQL. In particular, replay identity currently checks the movement key and warehouse, but not a durable immutable payload hash; do not cut over until this is implemented. No production migration, feature flag activation or route replacement is included.
