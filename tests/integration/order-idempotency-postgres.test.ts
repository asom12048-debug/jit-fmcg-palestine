import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";

const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
const client = new Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://invalid" });

describeDb("orders PostgreSQL idempotency constraint", () => {
  beforeAll(() => client.connect());
  afterAll(() => client.end());

  it("has a unique index or constraint on Order.idempotencyKey", async () => {
    const result = await client.query<{ indexdef: string }>(`SELECT indexdef FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'Order'`);
    expect(result.rows.some(row => /CREATE UNIQUE INDEX/i.test(row.indexdef) && /"idempotencyKey"/.test(row.indexdef))).toBe(true);
  });
});
