# Experimental PostgreSQL Inventory Adapter

This is a **separate, isolated prototype** and is not connected to the existing warehouse `StockBalance`, `StockMovement`, Orders, or production migrations. The existing warehouse schema has location, lot and bucket dimensions; the initial Inventory domain model does not yet represent them. Do not substitute the prototype tables for the live stock ledger.

The adapter uses PostgreSQL transactions, a row lock on the inventory position, a transaction-scoped advisory lock on the idempotency key, and a unique constraint on the request key. The negative and concurrency integration test is opt-in: set `RUN_INVENTORY_PG_TESTS=true` and `INVENTORY_TEST_DATABASE_URL` to a dedicated disposable PostgreSQL database, then run `npx vitest run src/modules/inventory/infrastructure/postgres-reservation.integration.test.ts`. Never use a shared or production database.

Before production integration: map warehouse/location/lot/bucket identity, reconcile with existing fulfillment reservations and stock movements, add audited migration and rollback, test distinct reservation IDs sharing a key, test transaction rollback, and run the dedicated PostgreSQL test in CI against a disposable service. Do not wire this adapter into Orders until those invariants and migration ownership are approved.
