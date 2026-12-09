CREATE TABLE "HasadFavorite" (
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("ownerId", "productId")
);
CREATE TABLE "HasadOrderRead" (
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
  "status" TEXT NOT NULL,
  PRIMARY KEY ("ownerId", "orderId")
);
CREATE TABLE "HasadCampaign" (
  "id" TEXT PRIMARY KEY,
  "title" TEXT NOT NULL CHECK (length("title") BETWEEN 1 AND 100),
  "description" TEXT NOT NULL CHECK (length("description") BETWEEN 1 AND 500),
  "startsAt" TIMESTAMPTZ NOT NULL,
  "endsAt" TIMESTAMPTZ NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  CHECK ("endsAt" > "startsAt")
);
CREATE INDEX "HasadCampaign_schedule" ON "HasadCampaign" ("startsAt", "endsAt") WHERE "enabled";
