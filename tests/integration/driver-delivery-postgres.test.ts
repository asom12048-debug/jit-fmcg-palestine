import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { testRequest } from "../helpers/test-request";

const auth = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { id: auth.userId, role: "DRIVER" } }) }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
 $queryRaw: (parts: TemplateStringsArray, ...values: unknown[]) => transaction().$queryRaw(parts, ...values),
 $transaction: async (action: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
  const tx = transaction();
  await tx.$executeRaw`SAVEPOINT delivery_request`;
  try {
   const result = await action(tx);
   await tx.$executeRaw`RELEASE SAVEPOINT delivery_request`;
   return result;
  } catch (error) {
   await tx.$executeRaw`ROLLBACK TO SAVEPOINT delivery_request`;
   await tx.$executeRaw`RELEASE SAVEPOINT delivery_request`;
   throw error;
  }
 },
} }));
import { POST } from "../../src/app/api/driver/confirm-delivery/route";
import { loadDriverOrderGps } from "@/lib/driver-order-gps";
import { driverStopLinks } from "@/lib/driver-stop-links";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "postgresql://invalid" }) });
const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;
let fixtureTransaction: Prisma.TransactionClient | undefined;
function transaction() {
 if (!fixtureTransaction) throw new Error("Delivery test requires a fixture transaction");
 return fixtureTransaction;
}
async function expectStatus(response: Response, expected: number) {
  if (response.status !== expected) {
    const body: unknown = await response.clone().json().catch(() => null);
    const error = body && typeof body === "object" && "error" in body ? (body as { error?: unknown }).error : null;
    const code = error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : "UNKNOWN";
    throw new Error(`Delivery API returned HTTP ${response.status}, expected ${expected}; error code: ${code}`);
  }
  expect(response.status).toBe(expected);
}

describeDb("assigned order delivery through the real API and PostgreSQL", () => {
 afterAll(() => db.$disconnect());
 it("loads the assigned stop, rejects an unassigned driver and wrong cash, then records delivery once", async () => {
  const rollback = new Error("Rollback delivery integration fixtures");
  try {
   await db.$transaction(async (tx) => {
    fixtureTransaction = tx;
    const tag = crypto.randomUUID();
    const email = (role: string) => `${role}-${tag}@test.invalid`;
    const driver = await tx.user.create({ data: { email: email("driver"), passwordHash: "unused", name: "Driver test", role: "DRIVER" } });
    const owner = await tx.user.create({ data: { email: email("retailer"), passwordHash: "unused", name: "Retailer test", role: "RETAILER" } });
    const store = await tx.retailerStore.create({ data: { ownerId: owner.id, shopName: "Delivery test", city: "Test", zone: "Test" } });
    const shift = await tx.driverShift.create({ data: { driverId: driver.id, totalLoadedValue: "125.50" } });
    const order = await tx.order.create({ data: { retailerId: store.id, shiftId: shift.id, status: "LOADED_ON_VEHICLE", subtotalAmount: "125.50", totalDiscountSaved: 0, totalCashbackEarned: "1.25", redeemedCashback: 0, finalPayableCod: "125.50" } });
    const idempotencyKey = crypto.randomUUID();
    const confirm = (cashCollected: number) => POST(new Request(testRequest("/api/driver/confirm-delivery"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, cashCollected, idempotencyKey }) }));
    auth.userId = `unassigned-${tag}`;
    expect(await loadDriverOrderGps(shift.id)).toEqual([]);
    await expectStatus(await confirm(125.5), 404);
    auth.userId = driver.id;
    const [stop] = await loadDriverOrderGps(shift.id);
    expect(stop?.orderId).toBe(order.id);
    expect(driverStopLinks(stop, { latitude: stop.registeredLatitude, longitude: stop.registeredLongitude }, stop.phone).gpsStatus).toBe("missing");
    await expectStatus(await confirm(125), 400);
    expect((await tx.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("LOADED_ON_VEHICLE");
    await expectStatus(await confirm(125.5), 200);
    await expectStatus(await confirm(125.5), 200);
    const delivered = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(delivered.status).toBe("DELIVERED_PAID");
    expect(delivered.deliveredAt).toBeInstanceOf(Date);
    expect(await loadDriverOrderGps(shift.id)).toEqual([]);
    const ledger = await tx.cashTransaction.findMany({ where: { shiftId: shift.id, type: "DELIVERY_COLLECTION" } });
    expect(ledger).toHaveLength(1);
    expect(ledger[0].amount.toFixed(2)).toBe("125.50");
    const balance = await tx.driverShift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(balance.currentCashInHand.toFixed(2)).toBe("125.50");
    expect(balance.totalCollectedCash.toFixed(2)).toBe("125.50");
    expect(await tx.cashbackLedger.count({ where: { orderId: order.id, type: "EARNED" } })).toBe(1);
    expect((await tx.retailerStore.findUniqueOrThrow({ where: { id: store.id } })).cashbackBalance.toFixed(2)).toBe("1.25");
    throw rollback;
   }, { isolationLevel: "Serializable", timeout: 15_000 });
  } catch (error) {
   if (error !== rollback) throw error;
  } finally {
   fixtureTransaction = undefined;
   auth.userId = "";
  }
 }, 20_000);
});
