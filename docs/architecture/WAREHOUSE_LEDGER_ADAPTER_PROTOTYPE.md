# Warehouse ledger reservation adapter prototype

Experimental and **not wired to Orders or production**. Uses existing `StockBalance` and `StockMovement` column shapes, but does not alter production schema. Requires exactly one AVAILABLE and one RESERVED row for an explicit warehouse/location/product/nullable-lot identity. Locks rows in stable ID order, updates both balances and versions, and writes two signed `StockMovement` audit records in one transaction.

The replay check uses the `:reserved` movement key; the corresponding `:available` movement is committed in the same transaction. Conflicting replays are rejected. The disposable PostgreSQL suite tests atomic rollback after a forced movement failure, replay, conflicting keys, insufficient stock and competing reservations. The CI workflow's existing Vitest file glob discovers the suite.

**Remaining production blockers:** existing `StockBalance` nullable-lot uniqueness, potential key suffix collisions across unrelated callers, warehouse movement semantics and signed quantity convention, durable fulfillment allocation linkage, multi-lot reservation strategy, and compatibility with existing stock workflows require owner review. No production wiring or migration is authorized by this prototype.
