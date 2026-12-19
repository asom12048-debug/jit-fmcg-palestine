# Orders reservation migration plan (no production cutover)

## Baseline
The existing `src/app/api/admin/warehouse/orders/[orderId]/reserve/route.ts` owns a Prisma Serializable transaction with whole-transaction retry, order and warehouse validation, multi-location/lot planning, stock bucket transfers, fulfillment allocations and paired stock movements. It must remain the sole production writer until parity is demonstrated.

## New seam
`src/modules/inventory/application/unified-reservation.ts` defines `reserveOrderUnified` and a `UnifiedReservationTransactionRunner`. The application service does not start nested transactions, import Prisma, or commit independently. A future infrastructure adapter must implement the port against the *same* Prisma transaction client for all writes, including the fulfillment status and movement records.

## Phased migration
1. **Characterization**: preserve and expand current Orders route tests for authorization, invalid warehouse/order status, exact replay, altered payload, shortage, FEFO, blocked/expired lots, multi-location/lot splits, PICK compatibility, concurrency and P2034 retries.
2. **Adapter in isolation**: implement `UnifiedReservationTransaction` using the existing Prisma transaction handle, including complete replay identity and deterministic movement keys. Preserve `incrementStockBalance` behavior and reject duplicate no-lot balance/allocation identities until a reviewed uniqueness migration is available.
3. **Disposable PostgreSQL parity**: run the legacy route and new service independently on equivalent fresh fixtures; compare fulfillment, allocation, balance and movement snapshots. Never execute both writers for the same order.
4. **Fault injection**: fail after each write stage; verify no partial fulfillment, allocations, movements or balance updates. Exercise concurrent requests and bounded complete-transaction retries.
5. **Controlled cutover**: in a separate reviewed PR, switch the existing route to delegate to the new service through a single composition root. Keep authorization, request schema, response/error semantics and observability unchanged. Do not dual-write.
6. **Release/rollback**: enable only after dependencies #105/#106/#107, final CI and owner signoff. Roll back by routing new requests to the legacy implementation, not by undoing committed inventory. Audit and reconcile any in-flight operations first.

## Acceptance gates
- One transaction per order reservation, no nested commits or external side effects in retryable work.
- Allocation sums equal order item quantities; each allocation belongs to the correct order, product, warehouse, location and eligible lot.
- `0 <= pickedQuantity <= reservedQuantity`; no release of picked quantities.
- AVAILABLE and RESERVED movements reconcile to zero net quantity per transfer, with unique, collision-resistant idempotency identities.
- No-lot (`lotId = NULL`) duplicates are detected and safely remediated before relying on uniqueness.
- Every failure stage rolls back all writes; exact replay does not write again; changed payload conflicts.
- Security, browser, PostgreSQL, typecheck and architecture gates pass on the final commit.

## Current status
This PR adds the transaction-scoped application seam and unit tests only. No production Prisma adapter or route cutover is claimed. Keep PR draft.
