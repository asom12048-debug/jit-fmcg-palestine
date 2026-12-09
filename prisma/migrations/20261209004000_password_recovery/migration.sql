CREATE TABLE "PasswordReset" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "issuedAt" TIMESTAMPTZ NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL
);
CREATE TABLE "PasswordResetBudget" (
  "scope" TEXT PRIMARY KEY,
  "windowAt" TIMESTAMPTZ NOT NULL,
  "count" INTEGER NOT NULL CHECK ("count" > 0)
);
