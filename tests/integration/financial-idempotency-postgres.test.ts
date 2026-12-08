import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";

const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
const client = new Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://invalid" });

describeDb("financial idempotency database constraint", () => {
  beforeAll(() => client.connect());
  afterAll(() => client.end());

  it("rejects duplicate financial operation keys", async () => {
    await client.query("BEGIN");
    try {
      const suffix = crypto.randomUUID();
      const userId = `financial-user-${suffix}`;
      const shiftId = `financial-shift-${suffix}`;
      await client.query(`INSERT INTO "User" ("id","email","passwordHash","name","role","createdAt","updatedAt") VALUES ($1,$2,'unused','Financial test','DRIVER',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`, [userId, `${suffix}@test.invalid`]);
      await client.query(`INSERT INTO "DriverShift" ("id","driverId","createdAt") VALUES ($1,$2,CURRENT_TIMESTAMP)`, [shiftId, userId]);
      const key = crypto.randomUUID();
      await client.query(`INSERT INTO "CashTransaction" ("id", "shiftId", "type", "amount", "idempotencyKey", "createdAt") VALUES ($1,$2,'ATM_DEPOSIT',1,$3,CURRENT_TIMESTAMP)`, [crypto.randomUUID(), shiftId, key]);
      await expect(client.query(`INSERT INTO "CashTransaction" ("id", "shiftId", "type", "amount", "idempotencyKey", "createdAt") VALUES ($1,$2,'ATM_DEPOSIT',1,$3,CURRENT_TIMESTAMP)`, [crypto.randomUUID(), shiftId, key])).rejects.toMatchObject({ code: "23505" });
    } finally { await client.query("ROLLBACK"); }
  });
});
