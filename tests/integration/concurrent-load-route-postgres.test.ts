import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { testRequest } from "../helpers/test-request";

const session = vi.hoisted(() => ({ id: "", role: "ADMIN" as const }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: <T>(callback: (tx: Prisma.TransactionClient) => Promise<T>, options?: { isolationLevel?: Prisma.TransactionIsolationLevel }) => database!.$transaction(callback, options),
  },
}));
import { POST as loadOrder } from "../../src/app/api/admin/warehouse/orders/[orderId]/load/route";

const enabled = process.env.RUN_DB_TESTS === "true";
const describeDb = enabled ? describe : describe.skip;
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Use a dedicated local PostgreSQL _test database");
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 8 }) }) : undefined;

describeDb("actual warehouse load API: concurrent same-order requests", () => {
  afterAll(async () => { await database?.$disconnect(); });
  it("creates one driver custody, accepts same-key replay and rejects changed-key replay", async () => {
    const db = database!, tag = randomUUID();
    const admin = await db.user.create({ data: { role: "ADMIN", name: "Test admin", email: `admin-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    session.id = admin.id;
    const driver = await db.user.create({ data: { role: "DRIVER", name: "Test driver", email: `driver-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    const retailer = await db.user.create({ data: { role: "RETAILER", name: "Test retailer", email: `retailer-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    const store = await db.retailerStore.create({ data: { ownerId: retailer.id, shopName: "Test", city: "Test", zone: "Test" } });
    const supplier = await db.supplier.create({ data: { name: tag } });
    const product = await db.product.create({ data: { sku: tag, name: "Test product", category: "Test", unitSize: "Unit", supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await db.warehouse.create({ data: { code: tag, name: "Test warehouse", city: "Test" } });
    const location = await db.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: "PICK", name: "Picking", type: "PICKING" } });
    const order = await db.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: 7, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: 7, items: { create: { productId: product.id, quantity: 7, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } }, include: { items: true } });
    const fulfillment = await db.orderFulfillment.create({ data: { orderId: order.id, warehouseId: warehouse.id, status: "PICKED", allocations: { create: { orderItemId: order.items[0].id, productId: product.id, locationId: location.id, reservedQuantity: 7, pickedQuantity: 7 } } } });
    await db.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "PICKED", quantity: 7 } });
    try {
      const key = randomUUID();
      const invoke = (idempotencyKey: string) => loadOrder(new Request(testRequest(`/api/admin/warehouse/orders/${order.id}/load`), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ warehouseId: warehouse.id, driverId: driver.id, idempotencyKey }) }), { params: Promise.resolve({ orderId: order.id }) });
      const responses = await Promise.all([invoke(key), invoke(key)]);
      expect(responses.map(response => response.status).sort()).toEqual([200, 200]);
      const stop = await db.deliveryStop.findUnique({ where: { orderId: order.id }, include: { deliveredItems: true, run: true } });
      expect(stop).not.toBeNull();
      expect(stop!.run.driverId).toBe(driver.id);
      expect(stop!.deliveredItems).toHaveLength(1);
      expect(stop!.deliveredItems[0].loadedQuantity).toBe(7);
      expect(await db.deliveryStop.count({ where: { orderId: order.id } })).toBe(1);
      expect(await db.deliveryRun.count({ where: { warehouseId: warehouse.id } })).toBe(1);
      expect((await db.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillment.id } })).status).toBe("LOADED");
      const balances = await db.stockBalance.findMany({ where: { warehouseId: warehouse.id, productId: product.id } });
      expect(balances.filter(balance => balance.bucket === "PICKED").reduce((sum, balance) => sum + balance.quantity, 0)).toBe(0);
      expect(balances.filter(balance => balance.bucket === "LOADED").reduce((sum, balance) => sum + balance.quantity, 0)).toBe(7);
      const movements = await db.stockMovement.findMany({ where: { warehouseId: warehouse.id, type: "LOAD" } });
      expect(movements).toHaveLength(2);
      expect(movements.map(movement => movement.quantity).sort((a, b) => a - b)).toEqual([-7, 7]);
      expect(movements.every(movement => movement.referenceId === stop!.runId)).toBe(true);
      expect((await invoke(key)).status).toBe(200);
      expect((await invoke(randomUUID())).status).toBe(409);
      expect(await db.stockMovement.count({ where: { warehouseId: warehouse.id, type: "LOAD" } })).toBe(2);
      expect(await db.deliveryRun.count({ where: { warehouseId: warehouse.id } })).toBe(1);
    } finally {
      await db.stockMovement.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.deliveryItem.deleteMany({ where: { stop: { orderId: order.id } } });
      await db.deliveryStop.deleteMany({ where: { orderId: order.id } });
      await db.deliveryRun.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.fulfillmentAllocation.deleteMany({ where: { fulfillmentId: fulfillment.id } });
      await db.orderFulfillment.delete({ where: { id: fulfillment.id } });
      await db.orderItem.deleteMany({ where: { orderId: order.id } });
      await db.order.delete({ where: { id: order.id } });
      await db.stockBalance.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.warehouseLocation.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.warehouse.delete({ where: { id: warehouse.id } });
      await db.product.delete({ where: { id: product.id } });
      await db.supplier.delete({ where: { id: supplier.id } });
      await db.retailerStore.delete({ where: { id: store.id } });
      await db.user.deleteMany({ where: { id: { in: [admin.id, driver.id, retailer.id] } } });
      session.id = "";
    }
  }, 30000);
});
