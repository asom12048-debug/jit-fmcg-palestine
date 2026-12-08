CREATE TABLE "RetailerRewardUnlock" (
  "retailerId" TEXT PRIMARY KEY REFERENCES "RetailerStore"("id") ON DELETE CASCADE,
  "amount" DECIMAL(18,4) NOT NULL CHECK ("amount" >= 0)
);
CREATE TABLE "RetailerRewardUnlockLog" (
  "requestId" UUID PRIMARY KEY,
  "retailerId" TEXT NOT NULL REFERENCES "RetailerStore"("id") ON DELETE RESTRICT,
  "amount" DECIMAL(18,4) NOT NULL CHECK ("amount" >= 100),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
