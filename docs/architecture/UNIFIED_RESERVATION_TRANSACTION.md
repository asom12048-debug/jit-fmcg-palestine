# Unified reservation transaction: proposed design (not production wiring)

## Decision
There must be exactly one reservation orchestrator for an Order, with one database transaction covering `OrderFulfillment`, `FulfillmentAllocation`, `StockBalance` and `StockMovement`. Do not call `WarehouseLedgerReservationAdapter.reserve()` from the existing Orders reservation route: that adapter opens and commits its own transaction, and would create a second independent reservation.

## Input and ownership
Request: authenticated actor, order ID, warehouse ID, idempotency key. Orders owns the order and its item quantities; Inventory owns stock bucket transitions and movement audit. The application orchestrator coordinates through transaction-scoped ports. The request identity must bind order, warehouse, actor/tenant scope and immutable item quantities. Replay of a different payload under the same key must return a conflict, not a success.

## Transaction boundary
Run the entire operation under one `Serializable` transaction, with bounded whole-transaction retry for serialization/deadlock errors only. No network calls or emitted events inside retryable work. Each retry must reload the order, fulfillment and all stock balances.

1. Validate authorization, request shape, warehouse and order status before writing.
2. Begin transaction and check existing fulfillment by unique order ID; verify the stored request identity and complete allocations/movements before returning a replay result. If the order is already fulfilled with a different request, reject.
3. Load order items and plan allocation across eligible warehouses, locations and lots. Preserve existing expiry/blocked-lot and FEFO behavior; reject a shortage without partial writes. Require each item's allocated sum to equal its ordered base-unit quantity.
4. Lock the relevant AVAILABLE and RESERVED balance rows in a stable order. Revalidate quantities and versions after locking. Do not create missing RESERVED rows without a separately reviewed uniqueness strategy for nullable `lotId`.
5. Create `OrderFulfillment` and apply each allocation: decrement AVAILABLE, increment RESERVED, create `FulfillmentAllocation` with `pickedQuantity=0`, then insert paired signed `StockMovement` records. All operations use the *same* transaction handle and deterministic, collision-resistant movement idempotency keys scoped by order, item, location, lot, bucket and operation.
6. Verify the ledger reconciliation: each transfer has matching negative AVAILABLE and positive RESERVED movements, net movement is zero, and each order item's allocations sum to its requested quantity. Set fulfillment status RESERVED only once all writes succeed.
7. Commit. On any error, roll back every write. Retry the complete transaction only for recognized serialization/deadlock conflicts, within a bounded policy. Return a deterministic result.

## Preconditions before implementation
- Review existing `src/app/api/admin/warehouse/orders/[orderId]/reserve/route.ts`, which already performs these operations in a Prisma serializable transaction. Prefer extracting that implementation into one transaction-scoped application service rather than creating a second writer.
- Resolve the `lotId IS NULL` uniqueness gap for both StockBalance and FulfillmentAllocation after checking existing duplicate data. Do not deploy an unreviewed migration.
- Define movement sign and reference semantics consistent with the existing PICK/LOAD routes.
- Bind idempotency to the full request, not merely the warehouse ID; existing fulfillment replay must not silently accept a different item payload.
- Keep the experimental warehouse adapter disconnected until it can accept an existing transaction handle and allocation identity; it must not call BEGIN/COMMIT when invoked by the orchestrator.

## Required isolated PostgreSQL acceptance tests
- Two concurrent reservations against the same stock: no oversell, no duplicate fulfillment, and consistent ledger.
- Exact replay: no new movements, balances or allocations; altered payload or key conflict: reject.
- Inject failure after each stage (AVAILABLE update, RESERVED update, allocation insert, first movement, second movement, status update): full rollback.
- Multi-location and multi-lot splits, blocked/expired lots, no-lot duplicate uniqueness, shortages and no partial allocations.
- PICK compatibility: `0 <= pickedQuantity <= reservedQuantity`, with no release of picked units.
- Reconciliation across balances, allocations and movements, including retries after serialization conflicts.

## Rollout
Implement as a new transaction-scoped service behind an internal feature flag, validate parity against existing Orders behavior using disposable PostgreSQL fixtures, and only then replace the existing route's inline logic in a separate reviewed PR. Do not dual-write or activate in production before approval.
