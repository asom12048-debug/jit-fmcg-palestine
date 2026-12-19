# Nullable lot uniqueness: gated migration proposal

Do NOT apply to production automatically. PostgreSQL ordinary UNIQUE constraints permit multiple NULL values. Current `StockBalance(locationId, productId, lotId, bucket)` and `FulfillmentAllocation(fulfillmentId, orderItemId, locationId, lotId)` therefore need a reviewed strategy for `lotId IS NULL`.

## Mandatory read-only preflight
Run on a read-only database session and investigate every returned row:

```sql
SELECT "locationId", "productId", bucket, count(*) AS duplicates
FROM "StockBalance" WHERE "lotId" IS NULL
GROUP BY "locationId", "productId", bucket HAVING count(*) > 1;

SELECT "fulfillmentId", "orderItemId", "locationId", count(*) AS duplicates
FROM "FulfillmentAllocation" WHERE "lotId" IS NULL
GROUP BY "fulfillmentId", "orderItemId", "locationId" HAVING count(*) > 1;
```

## Migration option
After resolving duplicates and verifying PostgreSQL version compatibility, use a migration-reviewed unique index with `NULLS NOT DISTINCT` for each composite key, or equivalent partial unique indexes for the NULL-lot subset. Do not silently merge rows: reconcile quantities, versions, movements, picked units and fulfillment history first. Build and verify indexes in a disposable copy, document locking/rollback, and only then schedule a production migration with the warehouse owner.

## Acceptance
- Both preflight queries return zero rows after reconciliation.
- Concurrent inserts with NULL lots cannot create duplicate logical balances/allocations.
- Existing non-NULL lot behavior is preserved.
- Orders reserve/PICK/load tests and fresh migrations remain green.
- No changes to production schema are included in PR #107.
