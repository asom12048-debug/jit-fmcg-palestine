import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { Client } from "pg";

const run = process.env.RUN_DB_TESTS === "true";
const describeDb = run ? describe : describe.skip;
const connectionString = process.env.DATABASE_URL ?? "postgresql://invalid";
const client = new Client({ connectionString });
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const migrationPath = "prisma/migrations/20261208041000_backfill_cashback_redemption_intent/migration.sql";

describeDb("historical cashback redemption intent backfill", () => {
  beforeAll(async () => {
    await client.connect();
  });

  afterAll(async () => {
    await client.end();
  });

  it("backfills amount evidence and ledger evidence, preserves no-evidence rows, and is idempotent", async () => {
    const userId = `backfill-user-${suffix}`;
    const retailerId = `backfill-retailer-${suffix}`;
    const amountOrderId = `backfill-amount-${suffix}`;
    const ledgerOrderId = `backfill-ledger-${suffix}`;
    const noEvidenceOrderId = `backfill-none-${suffix}`;
    const ledgerId = `backfill-entry-${suffix}`;

    await client.query("BEGIN");
    try {
      await client.query(
        `INSERT INTO "User" ("id", "email", "passwordHash", "name", "role", "createdAt", "updatedAt")
         VALUES ($1, $2, 'not-used', 'اختبار ترحيل Cashback', 'RETAILER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [userId, `cashback-backfill-${suffix}@jit.ps`],
      );
      await client.query(
        `INSERT INTO "RetailerStore" ("id", "ownerId", "shopName", "city", "zone", "createdAt", "updatedAt")
         VALUES ($1, $2, 'متجر اختبار الترحيل', 'نابلس', 'اختبار', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [retailerId, userId],
      );

      const insertOrder = `INSERT INTO "Order"
        ("id", "retailerId", "redeemCashbackRequested", "subtotalAmount", "totalDiscountSaved", "totalCashbackEarned", "redeemedCashback", "finalPayableCod", "createdAt", "updatedAt")
        VALUES ($1, $2, false, 100.00, 0.00, 0.0000, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
      await client.query(insertOrder, [amountOrderId, retailerId, "10.0000", "90.00"]);
      await client.query(insertOrder, [ledgerOrderId, retailerId, "0.0000", "100.00"]);
      await client.query(insertOrder, [noEvidenceOrderId, retailerId, "0.0000", "100.00"]);
      await client.query(
        `INSERT INTO "CashbackLedger" ("id", "retailerId", "orderId", "type", "amount", "createdAt")
         VALUES ($1, $2, $3, 'REDEEMED', 5.0000, CURRENT_TIMESTAMP)`,
        [ledgerId, retailerId, ledgerOrderId],
      );

      const sql = await readFile(migrationPath, "utf8");
      await client.query(sql);
      await client.query(sql);

      const result = await client.query<{ id: string; requested: boolean }>(
        `SELECT "id", "redeemCashbackRequested" AS requested
         FROM "Order" WHERE "id" = ANY($1::text[])`,
        [[amountOrderId, ledgerOrderId, noEvidenceOrderId]],
      );
      const values = new Map(result.rows.map((row) => [row.id, row.requested]));
      expect(values.get(amountOrderId)).toBe(true);
      expect(values.get(ledgerOrderId)).toBe(true);
      expect(values.get(noEvidenceOrderId)).toBe(false);
    } finally {
      await client.query("ROLLBACK");
    }
  });
});
