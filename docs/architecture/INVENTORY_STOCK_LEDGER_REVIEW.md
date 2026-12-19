# Inventory to warehouse stock ledger: integration review

## Current separation
The experimental `PostgresInventoryReservationPort` persists only to `inventory_reservation_positions` and `inventory_reservation_requests`. It does **not** update existing `StockBalance`, `StockMovement`, `FulfillmentAllocation`, or `OrderFulfillment`. Its green tests cannot establish consistency with the live warehouse ledger. Do not connect it to Orders or deploy the prototype tables as production inventory.

## Existing schema and mismatches
- `StockBalance` is identified by warehouse, location, product, optional lot and stock bucket. It has `quantity` and `version`, not the prototype's single `on_hand`/`reserved` pair.
- `StockMovement` records warehouse, location, product, optional lot, movement type, bucket, before/after quantities, reference, actor and unique idempotency key. A reservation must record an auditable movement, not merely update a balance.
- `FulfillmentAllocation` tracks reservation quantity per order item, location and optional lot; `OrderFulfillment` tracks the order reservation lifecycle.
- `StockBalance` has a unique constraint including nullable `lotId`. PostgreSQL nullable unique columns require careful review for duplicate logical rows. Do not assume the existing constraint uniquely identifies no-lot balances.

## Required production mapping
1. Choose and document the exact warehouse/location/product/lot/bucket stock identity and base-unit conversion.
2. Lock the source AVAILABLE balance, validate its quantity, decrement AVAILABLE, increment RESERVED and insert a matching `StockMovement` record, all in **one** transaction. Agree on the existing movement semantics and signs first.
3. Persist an idempotent reservation identity linked to the fulfillment/order item and reconcile with existing `FulfillmentAllocation` records. Reject reused keys with differing payloads.
4. Test simultaneous requests, no-lot uniqueness, partial fulfillment, rollback after each SQL write, replay, and reconciliation of total stock across buckets and movement history.
5. Preserve current warehouse schema and data until migrations, compatibility, rollback and audit reviews are approved.

## Regression coverage added
The isolated PostgreSQL suite now checks rollback after an injected insert failure, exact replay without a second stock change, conflicting reservation IDs and quantities, and two concurrent requests with one shared idempotency key. These tests exercise only the prototype tables and are gated by `RUN_INVENTORY_PG_TESTS` and a dedicated disposable `INVENTORY_TEST_DATABASE_URL`.
