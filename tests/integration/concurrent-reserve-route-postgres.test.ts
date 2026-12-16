import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { testRequest } from "../helpers/test-request";

const session = vi.hoisted(() => ({ id: "", role: "ADMIN" as const }));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: session }) }));
vi.mock("@/lib/prisma", () => ({ prisma: database }));
import { POST as reserveOrder } from "../../src/app/api/admin/warehouse/orders/[orderId]/reserve/route";

const enabled = process.env.RUN_DB_TESTS === "true";
const describeDb = enabled ? describe : describe.skip;
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) {
    throw new Error("Use a dedicated local PostgreSQL _test database");
  }
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 8 }) }) : undefined;

describeDb("actual warehouse reserve API: concurrent orders", () => {
  afterAll(async () => { await database?.$disconnect(); });

  it("does not double-reserve the same ten units for two seven-unit orders", async () => {
    const db = database!;
    const tag = randomUUID();
    const admin = await db.user.create({ data: { role: "ADMIN", name: "Reservation test admin", email: `${tag}@test.invalid`, passwordHash: "fixture-only" } });
    session.id = admin.id;
    const retailer = await db.user.create({ data: { role: "RETAILER", name: "Reservation test retailer", email: `retailer-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    const store = await db.retailerStore.create({ data: { ownerId: retailer.id, shopName: "Reservation test", city: "Test", zone: "Test" } });
    const supplier = await db.supplier.create({ data: { name: `Reservation ${tag}` } });
    const product = await db.product.create({ data: { sku: tag, name: "Reservation test product", category: "Test", unitSize: "Unit", supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await db.warehouse.create({ data: { code: tag, name: "Reservation test warehouse", city: "Test" } });
    const location = await db.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: "REC", name: "Receiving", type: "RECEIVING" } });
    await db.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "AVAILABLE", quantity: 10 } });
    const makeOrder = () => db.order.create({ data: {
      idempotencyKey: randomUUID(), retailerId: store.id, subtotalAmount: 7,
      totalDiscountSaved: 0, totalCashbackEarned: 0, redeemedCashback: 0,
      finalPayableCod: 7, items: { create: { productId: product.id, quantity: 7, unitWholesalePrice: 1, appliedDiscountPct: 0, unitNetPrice: 1, cashbackPct: 0, earnedCashbackAmount: 0 } },
    } });
    const orders = [await makeOrder(), await makeOrder()];

    try {
      const invoke = (orderId: string) => reserveOrder(
        new Request(testRequest(`/api/admin/warehouse/orders/${orderId}/reserve`), {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ warehouseId: warehouse.id, idempotencyKey: randomUUID() }),
        }),
        { params: Promise.resolve({ orderId }) },
      );
      const responses = await Promise.all(orders.map(order => invoke(order.id)));
      const statuses = responses.map(response => response.status).sort((a, b) => a - b);
      // If the losing transaction returns P2034 instead of 409, this assertion
      // reveals a retry/error-mapping gap in the real route.
      expect(statuses).toEqual([200, 409]);
      const fulfillmentCount = await db.orderFulfillment.count({ where: { orderId: { in: orders.map(order => order.id) } } });
      expect(fulfillmentCount).toBe(1);
      const available = await db.stockBalance.aggregate({ where: { warehouseId: warehouse.id, productId: product.id, bucket: "AVAILABLE" }, _sum: { quantity: true } });
      const reserved = await db.stockBalance.aggregate({ where: { warehouseId: warehouse.id, productId: product.id, bucket: "RESERVED" }, _sum: { quantity: true } });
      expect(available._sum.quantity).toBe(3);
      expect(reserved._sum.quantity).toBe(7);
      const movements = await db.stockMovement.findMany({ where: { warehouseId: warehouse.id, type: "RESERVATION" } });
      expect(movements).toHaveLength(2);
      expect(movements.reduce((sum, movement) => sum + movement.quantity, 0)).toBe(0);
    } finally {
      await db.stockMovement.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.fulfillmentAllocation.deleteMany({ where: { fulfillment: { orderId: { in: orders.map(order => order.id) } } } });
      await db.orderFulfillment.deleteMany({ where: { orderId: { in: orders.map(order => order.id) } } });
      await db.orderItem.deleteMany({ where: { orderId: { in: orders.map(order => order.id) } } });
      await db.order.deleteMany({ where: { id: { in: orders.map(order => order.id) } } });
      await db.stockBalance.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.warehouseLocation.deleteMany({ where: { warehouseId: warehouse.id } });
      await db.warehouse.delete({ where: { id: warehouse.id } });
      await db.product.delete({ where: { id: product.id } });
      await db.supplier.delete({ where: { id: supplier.id } });
      await db.retailerStore.delete({ where: { id: store.id } });
      await db.user.deleteMany({ where: { id: { in: [retailer.id, admin.id] } } });
      session.id = "";
    }
  }, 30000);
});
