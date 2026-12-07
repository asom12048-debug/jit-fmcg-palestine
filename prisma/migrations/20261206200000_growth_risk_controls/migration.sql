ALTER TABLE "RetailerStore"
  ADD COLUMN "dailyOrderLimit" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN "maxDailySpend" DECIMAL(14,2) NOT NULL DEFAULT 5000,
  ADD COLUMN "orderCooldownMinutes" INTEGER NOT NULL DEFAULT 10;
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
ALTER TABLE "RetailerStore" ADD CONSTRAINT "retailer_growth_risk_limits" CHECK (
  "dailyOrderLimit" BETWEEN 1 AND 20 AND
  "maxDailySpend" > 0 AND
  "orderCooldownMinutes" BETWEEN 0 AND 1440
);
