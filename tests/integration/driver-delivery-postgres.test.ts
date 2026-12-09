import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const auth = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/authorize", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/authorize")>(), requireRole: async () => ({ user: { id: auth.userId, role: "DRIVER" } }) }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ get prisma() { return db; } }));
import { POST } from "../../src/app/api/driver/confirm-delivery/route";
import { loadDriverOrderGps } from "@/lib/driver-order-gps";
import { driverStopLinks } from "@/lib/driver-stop-links";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "postgresql://invalid" }) });
const describeDb = process.env.RUN_DB_TESTS === "true" ? describe : describe.skip;

describeDb("assigned order delivery through the real API and PostgreSQL", () => {
 afterAll(() => db.$disconnect());
 it("loads the assigned stop, rejects an unassigned driver and wrong cash, then records delivery once", async () => {
  const tag = crypto.randomUUID();
  const email = (role: string) => `${role}-${tag}@test.invalid`;
  const driver = await db.user.create({ data: { email: email("driver"), passwordHash: "unused", name: "Driver test", role: "DRIVER" } });
  try {
   const owner = await db.user.create({ data: { email: email("retailer"), passwordHash: "unused", name: "Retailer test", role: "RETAILER" } });
   try {
    const store = await db.retailerStore.create({ data: { ownerId: owner.id, shopName: "Delivery test", city: "Test", zone: "Test" } });
    try {
     const shift = await db.driverShift.create({ data: { driverId: driver.id, totalLoadedValue: "125.50" } });
     try {
      const order = await db.order.create({ data: { retailerId: store.id, shiftId: shift.id, status: "LOADED_ON_VEHICLE", subtotalAmount: "125.50", totalDiscountSaved: 0, totalCashbackEarned: "1.25", redeemedCashback: 0, finalPayableCod: "125.50" } });
      const idempotencyKey = crypto.randomUUID();
      const confirm = (cashCollected: number) => POST(new Request("http://<scrubbed-url-domain>/api/driver/confirm-delivery", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.id, cashCollected, idempotencyKey }) }));
      auth.userId = `unassigned-${tag}`;
      expect(await loadDriverOrderGps(shift.id)).toEqual([]);
      expect((await confirm(125.5)).status).toBe(404);
      auth.userId = driver.id;
      const [stop] = await loadDriverOrderGps(shift.id);
      expect(stop?.orderId).toBe(order.id);
      expect(driverStopLinks(stop, { latitude: stop.registeredLatitude, longitude: stop.registeredLongitude }, stop.phone).gpsStatus).toBe("missing");
      expect((await confirm(125)).status).toBe(400);
      expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("LOADED_ON_VEHICLE");
      expect((await confirm(125.5)).status).toBe(200);
      expect((await confirm(125.5)).status).toBe(200);
      const delivered = await db.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(delivered.status).toBe("DELIVERED_PAID");
      expect(delivered.deliveredAt).toBeInstanceOf(Date);
      expect(await loadDriverOrderGps(shift.id)).toEqual([]);
      const ledger = await db.cashTransaction.findMany({ where: { shiftId: shift.id, type: "DELIVERY_COLLECTION" } });
      expect(ledger).toHaveLength(1);
      expect(ledger[0].amount.toFixed(2)).toBe("125.50");
      const balance = await db.driverShift.findUniqueOrThrow({ where: { id: shift.id } });
      expect(balance.currentCashInHand.toFixed(2)).toBe("125.50");
      expect(balance.totalCollectedCash.toFixed(2)).toBe("125.50");
      expect(await db.cashbackLedger.count({ where: { orderId: order.id, type: "EARNED" } })).toBe(1);
      expect((await db.retailerStore.findUniqueOrThrow({ where: { id: store.id } })).cashbackBalance.toFixed(2)).toBe("1.25");
     } finally {
      await db.cashbackLedger.deleteMany({ where: { retailerId: store.id } });
      await db.cashTransaction.deleteMany({ where: { shiftId: shift.id } });
      await db.order.deleteMany({ where: { shiftId: shift.id } });
      await db.driverShift.delete({ where: { id: shift.id } });
     }
    } finally { await db.retailerStore.delete({ where: { id: store.id } }); }
   } finally { await db.user.delete({ where: { id: owner.id } }); }
  } finally { await db.user.delete({ where: { id: driver.id } }); }
 });
});
