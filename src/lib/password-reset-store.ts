import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createResetToken, digestResetValue, resetLifetimeMinutes, resetTokenPattern } from "@/lib/password-reset-policy";

// A bounded database-wide budget, shared by all app replicas. Apply per-client limits at ingress as well.
export async function takeResetBudget(scope: "request" | "complete") {
  const result = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "PasswordResetBudget" AS b ("scope", "windowAt", "count") VALUES (${scope}, date_trunc('minute', CURRENT_TIMESTAMP), 1)
    ON CONFLICT ("scope") DO UPDATE SET
      "count" = CASE WHEN b."windowAt" < EXCLUDED."windowAt" THEN 1 ELSE b."count" + 1 END,
      "windowAt" = GREATEST(b."windowAt", EXCLUDED."windowAt")
    WHERE b."windowAt" < EXCLUDED."windowAt" OR b."count" < 60
    RETURNING "count"`;
  return result.length === 1;
}

export async function issuePasswordReset(email: string) {
  const token = createResetToken();
  const tokenHash = digestResetValue(token);
  const issued = await prisma.$queryRaw<{ userId: string }[]>`
    INSERT INTO "PasswordReset" AS r ("userId", "tokenHash", "issuedAt", "expiresAt")
    SELECT "id", ${tokenHash}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + make_interval(mins => ${resetLifetimeMinutes}::int)
    FROM "User" WHERE "email" = ${email}
    ON CONFLICT ("userId") DO UPDATE SET "tokenHash" = EXCLUDED."tokenHash", "issuedAt" = EXCLUDED."issuedAt", "expiresAt" = EXCLUDED."expiresAt"
    WHERE r."issuedAt" <= CURRENT_TIMESTAMP - interval '5 minutes'
    RETURNING "userId"`;
  return issued.length ? token : null;
}

export async function consumePasswordReset(token: string, password: string) {
  if (!resetTokenPattern.test(token)) return null;
  const digest = digestResetValue(token);
  const matches = await prisma.$queryRaw<{ userId: string }[]>`SELECT "userId" FROM "PasswordReset" WHERE "tokenHash" = ${digest} AND "expiresAt" > CURRENT_TIMESTAMP`;
  if (!matches.length) return null;
  const passwordHash = await hash(password, 12);
  // Delete and update in one statement: a concurrent redemption can never change the password twice.
  const rows = await prisma.$queryRaw<{ email: string }[]>`
    WITH redeemed AS (DELETE FROM "PasswordReset" WHERE "tokenHash" = ${digest} AND "expiresAt" > CURRENT_TIMESTAMP RETURNING "userId")
    UPDATE "User" u SET "passwordHash" = ${passwordHash} FROM redeemed WHERE u."id" = redeemed."userId" RETURNING u."email"`;
  return rows[0]?.email ?? null;
}
