# Orders parity and merge dependency review

## Current route and new seam
The legacy Orders reserve route already plans FEFO allocations, creates fulfillment, updates stock buckets, inserts allocations and paired movement audit records within one Prisma Serializable transaction. The new `reserveOrderUnified` service remains disconnected. `createPrismaUnifiedTransactionRunner` supplies a scoped Serializable transaction boundary, but a complete `UnifiedReservationTransaction` implementation and PostgreSQL parity suite are still required. Do not claim Orders parity based on runner unit tests.

## Parity acceptance matrix
- Same HTTP auth, validation, response and error semantics as the legacy route.
- Same blocked/expired-lot filtering and FEFO multi-location planning.
- Identical balance, allocation and movement snapshots for equivalent fresh PostgreSQL fixtures.
- Replay with identical identity writes nothing; changed payload conflicts.
- Full rollback on injected failure after each write and bounded P2034 retries.
- Existing PICK/LOAD transitions and reconciliation remain unchanged.

## Dependency order verified from PR metadata
PR #105 is a draft based on `refactor/orders-layer-boundaries` and depends on #104/#97. PR #106 is a draft based on #105. PR #107 is a draft based on #106. Merge or reconcile prerequisite branches first, rebase and rerun all checks on final heads, then obtain review before any PR #107 merge. No automatic merge is performed here.
