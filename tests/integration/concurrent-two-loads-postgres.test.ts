import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { testRequest } from "../helpers/test-request";

const session = vi.hoisted(() => ({ id: "", role: "ADMIN" as const }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, options?: { isolationLevel?: Prisma.TransactionIsolationLevel }) => database!.$transaction(fn, options) } }));
import { POST as load } from "../../src/app/api/admin/warehouse/orders/[orderId]/load/route";

const enabled = process.env.RUN_DB_TESTS === "true";
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Dedicated local PostgreSQL _test database required");
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 12 }) }) : undefined;

(enabled ? describe : describe.skip)("INV-03 independent concurrent loads of shared picked stock", () => {
  afterAll(async () => { await database?.$disconnect(); });
  it("loads two distinct orders once each, accepts exact replay and rejects changed key", async () => {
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
    const orders = [];
    for (const quantity of [5, 7]) {
      const order = await db.order.create({ data: { idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: quantity, totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0, finalPayableCod: quantity, items: { create: { productId: product.id, quantity, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } } }, include: { items: true } });
      await db.orderFulfillment.create({ data: { orderId: order.id, warehouseId: warehouse.id, status: "PICKED", allocations: { create: { orderItemId: order.items[0].id, productId: product.id, locationId: location.id, reservedQuantity: quantity, pickedQuantity: quantity } } } });
      orders.push(order);
    }
    await db.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "PICKED", quantity: 12 } });
    // Distinct stable keys per operation: replay must reuse its original key.
    const keys = new Map(orders.map(order => [order.id, randomUUID()]));
    try {
      const invoke = (orderId: string, idempotencyKey = keys.get(orderId)!) => load(new Request(testRequest(`/api/admin/warehouse/orders/${orderId}/load`), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ warehouseId: warehouse.id, driverId: driver.id, idempotencyKey }) }), { params: Promise.resolve({ orderId }) });
      const responses = await Promise.all(orders.map(order => invoke(order.id)));
      expect(responses.map(response => response.status)).toEqual([200, 200]);
      expect(await db.deliveryStop.count({ where: { orderId: { in: orders.map(order => order.id) } } })).toBe(2);
      expect(await db.deliveryRun.count({ where: { warehouseId: warehouse.id } })).toBe(2);
      expect(await db.orderFulfillment.count({ where: { orderId: { in: orders.map(order => order.id) }, status: "LOADED" } })).toBe(2);
      const balances = await db.stockBalance.findMany({ where: { warehouseId: warehouse.id, productId: product.id } });
      const sum = (bucket: "PICKED" | "LOADED") => balances.filter(balance => balance.bucket === bucket).reduce((total, balance) => total + balance.quantity, 0);
      expect(sum("PICKED")).toBe(0);
      expect(sum("LOADED")).toBe(12);
      const movements = await db.stockMovement.findMany({ where: { warehouseId: warehouse.id, type: "LOAD" } });
      expect(movements).toHaveLength(4);
      expect(movements.reduce((total, movement) => total + movement.quantity, 0)).toBe(0);
      expect(movements.filter(movement => movement.bucket === "PICKED").reduce((total, movement) => total + movement.quantity, 0)).toBe(-12);
      expect(movements.filter(movement => movement.bucket === "LOADED").reduce((total, movement) => total + movement.quantity, 0)).toBe(12);
      expect((await invoke(orders[0].id)).status).toBe(200);
      expect((await invoke(orders[0].id, randomUUID())).status).toBe(409);
      expect(await db.stockMovement.count({ where: { warehouseId: warehouse.id, type: "LOAD" } })).toBe(4);
    } finally {
      session.id = "";
    }
  }, 30000);
});
