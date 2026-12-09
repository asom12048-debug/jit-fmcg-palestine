CREATE TABLE "RetailerPhoneAccount" (
  "phone" TEXT PRIMARY KEY CHECK ("phone" ~ '^\+9705[69][0-9]{7}$'),
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "verifiedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "latitude" DOUBLE PRECISION NOT NULL CHECK ("latitude" BETWEEN -90 AND 90),
  "longitude" DOUBLE PRECISION NOT NULL CHECK ("longitude" BETWEEN -180 AND 180)
);
CREATE TABLE "RetailerSmsChallenge" (
  "phone" TEXT NOT NULL,
  "purpose" TEXT NOT NULL CHECK ("purpose" IN ('register','reset')),
  "tokenHash" TEXT NOT NULL,
  "verificationSid" TEXT,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("phone", "purpose")
);
CREATE TABLE "RetailerSmsLimit" (
  "key" TEXT PRIMARY KEY,
  "windowStart" TIMESTAMPTZ NOT NULL,
  "count" INTEGER NOT NULL CHECK ("count" > 0)
);
CREATE INDEX ON "RetailerSmsLimit" ("windowStart");
CREATE INDEX ON "RetailerSmsChallenge" ("expiresAt");
