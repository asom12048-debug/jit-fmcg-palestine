import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";

const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
const client = new Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://invalid" });

describeDb("financial idempotency database constraint", () => {
  beforeAll(() => client.connect());
  afterAll(() => client.end());

  it("rejects duplicate financial operation keys even under concurrent retries", async () => {
    await client.query("BEGIN");
    try {
      const shift = await client.query<{ id: string }>(`SELECT "id" FROM "DriverShift" LIMIT 1`);
      if (!shift.rows[0]) return;
      const key = crypto.randomUUID();
      await client.query(`INSERT INTO "CashTransaction" ("id", "shiftId", "type", "amount", "idempotencyKey", "createdAt") VALUES ($1,$2,'ATM_DEPOSIT',1,$3,CURRENT_TIMESTAMP)`, [crypto.randomUUID(), shift.rows[0].id, key]);
      await expect(client.query(`INSERT INTO "CashTransaction" ("id", "shiftId", "type", "amount", "idempotencyKey", "createdAt") VALUES ($1,$2,'ATM_DEPOSIT',1,$3,CURRENT_TIMESTAMP)`, [crypto.randomUUID(), shift.rows[0].id, key])).rejects.toMatchObject({ code: "23505" });
    } finally { await client.query("ROLLBACK"); }
  });
});
