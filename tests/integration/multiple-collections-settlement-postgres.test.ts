import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { testRequest } from "../helpers/test-request";

const session = vi.hoisted(() => ({ id: "", role: "ACCOUNTANT" as const }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, options?: { isolationLevel?: Prisma.TransactionIsolationLevel }) => database!.$transaction(fn, options) } }));
import { POST as settle } from "../../src/app/api/accountant/zero-out-shift/route";

const enabled = process.env.RUN_DB_TESTS === "true";
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Dedicated local PostgreSQL _test database required");
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 8 }) }) : undefined;

(enabled ? describe : describe.skip)("multiple collections settlement / real PostgreSQL", () => {
  afterAll(async () => { await database?.$disconnect(); });
  it("rejects variance and settles two distinct collections exactly once", async () => {
    const db = database!;
    const tag = randomUUID();
    const accountant = await db.user.create({ data: { role: "ACCOUNTANT", name: "Test accountant", email: `accountant-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    const driver = await db.user.create({ data: { role: "DRIVER", name: "Test driver", email: `driver-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    session.id = accountant.id;
    const shift = await db.driverShift.create({ data: { driverId: driver.id, currentCashInHand: 125, totalCollectedCash: 125 } });
    const keys = [randomUUID(), randomUUID()];
    await db.cashTransaction.createMany({ data: [
      { shiftId: shift.id, type: "DELIVERY_COLLECTION", amount: 50, idempotencyKey: keys[0], notes: "synthetic-order:one" },
      { shiftId: shift.id, type: "DELIVERY_COLLECTION", amount: 75, idempotencyKey: keys[1], notes: "synthetic-order:two" },
    ] });
    const key = randomUUID();
    const invoke = (amount: number, idempotencyKey = key) => settle(new Request(testRequest("/api/accountant/zero-out-shift"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shiftId: shift.id, cashHandedToAccountant: amount, idempotencyKey }) }));
    try {
      const collections = await db.cashTransaction.findMany({ where: { shiftId: shift.id, type: "DELIVERY_COLLECTION" } });
      expect(collections).toHaveLength(2);
      expect(collections.reduce((sum, entry) => sum + Number(entry.amount), 0)).toBe(125);
      expect((await invoke(124, randomUUID())).status).toBe(409);
      expect((await invoke(126, randomUUID())).status).toBe(409);
      expect((await db.driverShift.findUniqueOrThrow({ where: { id: shift.id } })).status).toBe("OPEN");
      const responses = await Promise.all([invoke(125), invoke(125)]);
      expect(responses.map(response => response.status)).toEqual([200, 200]);
      const bodies = await Promise.all(responses.map(response => response.json()));
      expect(bodies.filter(body => body.ok && body.data.replayed === false)).toHaveLength(1);
      expect(bodies.filter(body => body.ok && body.data.replayed === true)).toHaveLength(1);
      const final = await db.driverShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(final.status).toBe("ZEROED_OUT");
      expect(final.currentCashInHand.toString()).toBe("0");
      expect(final.cashHandedToAccountant.toString()).toBe("125");
      expect(await db.cashTransaction.count({ where: { shiftId: shift.id, type: "CASH_TO_ACCOUNTANT" } })).toBe(1);
      const audit = await db.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "AccountingAudit" WHERE "action" = 'SHIFT_SETTLED' AND "resourceId" = ${shift.id}`;
      expect(Number(audit[0]?.count)).toBe(1);
      expect((await invoke(125)).status).toBe(200);
      expect((await invoke(125, randomUUID())).status).toBe(409);
    } finally {
      // The test database is disposable. AccountingAudit is immutable by design;
      // do not delete its entries or disable database audit protections.
      session.id = "";
    }
  }, 30000);
});
