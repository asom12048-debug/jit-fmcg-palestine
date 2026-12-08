-- Backfill historical redemption intent without changing the checksum of the
-- preceding schema migration. The immutable ledger is authoritative, while
-- redeemedCashback covers legacy orders without a matching ledger entry.
UPDATE "Order" AS orders
SET "redeemCashbackRequested" = true
WHERE orders."redeemCashbackRequested" = false
  AND (
    orders."redeemedCashback" > 0
    OR EXISTS (
      SELECT 1
      FROM "CashbackLedger" AS ledger
      WHERE ledger."orderId" = orders."id"
        AND ledger."type" = 'REDEEMED'
    )
  );
