ALTER TYPE "CashTransactionType" ADD VALUE IF NOT EXISTS 'DELIVERY_COLLECTION';

ALTER TABLE "CashTransaction"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "CashTransaction_idempotencyKey_key"
ON "CashTransaction"("idempotencyKey");
