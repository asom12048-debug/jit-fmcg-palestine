import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const run = process.env.RUN_DB_TESTS === "true";
const describeDb = run ? describe : describe.skip;
const connectionString = process.env.DATABASE_URL ?? "postgresql://invalid";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const migrationPath = "prisma/migrations/20261208041000_backfill_cashback_redemption_intent/migration.sql";
let userId = "";
let retailerId = "";
const orderIds: string[] = [];

async function createOrder(redeemedCashback: string) {
  const order = await db.order.create({
    data: {
      retailerId,
      redeemCashbackRequested: false,
      subtotalAmount: "100.00",
      totalDiscountSaved: "0.00",
      totalCashbackEarned: "0.0000",
      redeemedCashback,
      finalPayableCod: redeemedCashback === "0.0000" ? "100.00" : "90.00",
    },
  });
  orderIds.push(order.id);
  return order;
}

describeDb("historical cashback redemption intent backfill", () => {
  beforeAll(async () => {
    await db.$queryRaw`SELECT 1`;
    const user = await db.user.create({ data: { email: `cashback-backfill-${suffix}@jit.ps`, name: "اختبار ترحيل Cashback", passwordHash: "not-used", role: "RETAILER" } });
    userId = user.id;
    retailerId = (await db.retailerStore.create({ data: { ownerId: userId, shopName: "متجر اختبار الترحيل", city: "نابلس", zone: "اختبار" } })).id;
  });

  afterAll(async () => {
    if (orderIds.length) {
      await db.cashbackLedger.deleteMany({ where: { orderId: { in: orderIds } } });
      await db.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    if (retailerId) await db.retailerStore.deleteMany({ where: { id: retailerId } });
    if (userId) await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });

  it("backfills amount evidence and ledger evidence, preserves no-evidence rows, and is idempotent", async () => {
    const amountEvidence = await createOrder("10.0000");
    const ledgerEvidence = await createOrder("0.0000");
    const noEvidence = await createOrder("0.0000");

    await db.cashbackLedger.create({ data: { retailerId, orderId: ledgerEvidence.id, type: "REDEEMED", amount: "5.0000" } });

    const sql = await readFile(migrationPath, "utf8");
    await db.$executeRawUnsafe(sql);
    await db.$executeRawUnsafe(sql);

    const rows = await db.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, redeemCashbackRequested: true } });
    const values = new Map(rows.map((row) => [row.id, row.redeemCashbackRequested]));

    expect(values.get(amountEvidence.id)).toBe(true);
    expect(values.get(ledgerEvidence.id)).toBe(true);
    expect(values.get(noEvidence.id)).toBe(false);
  });
});
