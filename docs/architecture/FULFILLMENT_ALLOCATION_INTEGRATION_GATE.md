# FulfillmentAllocation integration gate

**Review-only foundation, no production Orders wiring.** The existing reservation route already creates `OrderFulfillment`, updates AVAILABLE and RESERVED `StockBalance`, inserts `FulfillmentAllocation`, and records two `StockMovement` entries inside a serializable transaction. Calling the experimental ledger adapter separately would duplicate reservations.

The new pure validation module checks allocation ownership, warehouse/location/lot compatibility, blocked/expired lots, quantity bounds and split totals. The isolated PostgreSQL regression checks a proposed `UNIQUE NULLS NOT DISTINCT` key for nullable lots, a `picked <= reserved` check, and rollback of balance, movement and allocation writes together. This is a **test-only schema**, not a production migration.

Before connecting to Orders: (1) preserve the existing multi-location and FEFO planning, (2) reconcile existing duplicate NULL-lot records before a reviewed migration, (3) place balance, movements, fulfillment allocation and status updates in the *same* transaction, (4) prove replay/rollback/concurrency and picking compatibility using the actual schema, and (5) obtain warehouse ownership approval. Keep PR #107 draft.
