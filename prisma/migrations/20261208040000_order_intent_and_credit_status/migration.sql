ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'DELIVERED_CREDIT';

ALTER TABLE "Order"
ADD COLUMN "redeemCashbackRequested" BOOLEAN NOT NULL DEFAULT false;

-- Preserve historical intent wherever redemption actually occurred. The immutable
-- ledger is authoritative, while redeemedCashback covers legacy rows that may
-- predate or lack the matching ledger entry.
UPDATE "Order" AS orders
SET "redeemCashbackRequested" = true
WHERE orders."redeemedCashback" > 0
   OR EXISTS (
     SELECT 1
     FROM "CashbackLedger" AS ledger
     WHERE ledger."orderId" = orders."id"
       AND ledger."type" = 'REDEEMED'
   );
