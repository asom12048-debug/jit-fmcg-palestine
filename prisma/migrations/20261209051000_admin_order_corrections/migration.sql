CREATE TABLE "AdminOrderCorrection" (
 "id" TEXT PRIMARY KEY,
 "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE RESTRICT,
 "actorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "reason" TEXT NOT NULL CHECK (char_length("reason") BETWEEN 5 AND 300),
 "before" JSONB NOT NULL,
 "after" JSONB NOT NULL,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ON "AdminOrderCorrection" ("orderId", "createdAt" DESC);
