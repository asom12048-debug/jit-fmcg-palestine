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
import { confirmOrderDelivery } from "../../src/lib/confirm-order-delivery";
import { POST as settle } from "../../src/app/api/accountant/zero-out-shift/route";

const enabled = process.env.RUN_DB_TESTS === "true";
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Dedicated local PostgreSQL _test database required");
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 12 }) }) : undefined;
const db = () => database!;
const settleShift = (shiftId: string, amount: number, idempotencyKey = randomUUID()) => settle(new Request(testRequest("/api/accountant/zero-out-shift"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shiftId, cashHandedToAccountant: amount, idempotencyKey }) }));

async function fixture(amounts: number[]) {
  const tag = randomUUID();
  const accountant = await db().user.create({ data: { role: "ACCOUNTANT", name: "Accountant test", email: `accountant-${tag}@test.invalid`, passwordHash: "fixture-only" } });
  const driver = await db().user.create({ data: { role: "DRIVER", name: "Driver test", email: `driver-${tag}@test.invalid`, passwordHash: "fixture-only" } });
  const retailer = await db().user.create({ data: { role: "RETAILER", name: "Retailer test", email: `retailer-${tag}@test.invalid`, passwordHash: "fixture-only" } });
  const store = await db().retailerStore.create({ data: { ownerId: retailer.id, shopName: "Financial concurrency test", city: "Test", zone: "Test" } });
  const shift = await db().driverShift.create({ data: { driverId: driver.id } });
  const orders = [];
  for (const amount of amounts) {
    orders.push(await db().order.create({ data: { retailerId: store.id, shiftId: shift.id, status: "LOADED_ON_VEHICLE", subtotalAmount: amount, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: amount } }));
  }
  session.id = accountant.id;
  return { shift, driver, orders };
}
const collect = (orderId: string, driverId: string, amount: number, idempotencyKey = randomUUID()) => confirmOrderDelivery({ orderId, actorId: driverId, driverOnly: true, paymentMethod: "CASH", amount, idempotencyKey });
const count = (shiftId: string, type: "DELIVERY_COLLECTION" | "CASH_TO_ACCOUNTANT") => db().cashTransaction.count({ where: { shiftId, type } });

(enabled ? describe : describe.skip)("FIN independent PostgreSQL transactions", () => {
  afterAll(async () => { await database?.$disconnect(); });

  it("FIN-01: same-order concurrent collection is posted once and replayed", async () => {
    const { shift, driver, orders } = await fixture([80]);
    const key = randomUUID();
    const results = await Promise.all([collect(orders[0].id, driver.id, 80, key), collect(orders[0].id, driver.id, 80, key)]);
    expect(results.filter(result => !result.replayed)).toHaveLength(1);
    expect(results.filter(result => result.replayed)).toHaveLength(1);
    expect(await count(shift.id, "DELIVERY_COLLECTION")).toBe(1);
    const final = await db().driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(final.currentCashInHand.toString()).toBe("80");
    expect(final.totalCollectedCash.toString()).toBe("80");
    expect(await db().order.findUniqueOrThrow({ where: { id: orders[0].id } })).toMatchObject({ status: "DELIVERED_PAID" });
  }, 30000);

  it("FIN-02: distinct orders collect independently without lost shift increments", async () => {
    const { shift, driver, orders } = await fixture([80, 90]);
    const results = await Promise.all([collect(orders[0].id, driver.id, 80), collect(orders[1].id, driver.id, 90)]);
    expect(results.every(result => !result.replayed)).toBe(true);
    expect(await count(shift.id, "DELIVERY_COLLECTION")).toBe(2);
    const final = await db().driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(final.currentCashInHand.toString()).toBe("170");
    expect(final.totalCollectedCash.toString()).toBe("170");
  }, 30000);

  it("FIN-04: collection racing zero settlement never loses cash", async () => {
    const { shift, driver, orders } = await fixture([30]);
    const outcomes = await Promise.allSettled([collect(orders[0].id, driver.id, 30), settleShift(shift.id, 0)]);
    const deliverySucceeded = outcomes[0].status === "fulfilled";
    const settlementSucceeded = outcomes[1].status === "fulfilled" && outcomes[1].value.status === 200;
    expect(deliverySucceeded && settlementSucceeded).toBe(false);
    const final = await db().driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    if (deliverySucceeded) {
      expect(final.status).toBe("OPEN");
      expect(final.currentCashInHand.toString()).toBe("30");
      expect(await count(shift.id, "DELIVERY_COLLECTION")).toBe(1);
      expect(await count(shift.id, "CASH_TO_ACCOUNTANT")).toBe(0);
    } else {
      expect(settlementSucceeded).toBe(true);
      expect(final.status).toBe("ZEROED_OUT");
      expect(final.currentCashInHand.toString()).toBe("0");
      expect(await count(shift.id, "DELIVERY_COLLECTION")).toBe(0);
      const audits = await db().$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "AccountingAudit" WHERE "action" = 'SHIFT_SETTLED' AND "resourceId" = ${shift.id}`;
      expect(Number(audits[0]?.count)).toBe(1);
    }
  }, 30000);

  it("FIN-05: different settlement amounts and keys cannot settle twice", async () => {
    const { shift, driver, orders } = await fixture([80]);
    await collect(orders[0].id, driver.id, 80);
    const results = await Promise.all([settleShift(shift.id, 80), settleShift(shift.id, 79)]);
    expect(results.map(result => result.status).sort()).toEqual([200, 409]);
    expect(await count(shift.id, "CASH_TO_ACCOUNTANT")).toBe(1);
    const audits = await db().$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "AccountingAudit" WHERE "action" = 'SHIFT_SETTLED' AND "resourceId" = ${shift.id}`;
    expect(Number(audits[0]?.count)).toBe(1);
    const final = await db().driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(final.status).toBe("ZEROED_OUT");
    expect(final.currentCashInHand.toString()).toBe("0");
  }, 30000);
});
