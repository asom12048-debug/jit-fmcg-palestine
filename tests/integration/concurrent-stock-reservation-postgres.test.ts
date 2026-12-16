import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

// Database-level regression for the optimistic stockBalance update used by
// /api/admin/warehouse/orders/[orderId]/reserve. This is not an HTTP route test.
const enabled = process.env.RUN_DB_TESTS === "true";
const describeDb = enabled ? describe : describe.skip;
function testConnectionString() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) {
    throw new Error("Concurrent stock test requires a dedicated local _test PostgreSQL database");
  }
  return url.href;
}

const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testConnectionString(), max: 8 }) }) : undefined;

describeDb("concurrent stock reservation on PostgreSQL", () => {
  afterAll(async () => { await db?.$disconnect(); });

  it("never reserves more than available under competing transactions", async () => {
    const tag = randomUUID();
    const supplier = await db!.supplier.create({ data: { name: `Concurrent ${tag}` } });
    const product = await db!.product.create({ data: { sku: tag, name: "Concurrent stock", category: "Test", unitSize: "Unit", supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await db!.warehouse.create({ data: { code: tag, name: "Concurrent warehouse", city: "Test" } });
    const location = await db!.warehouseLocation.create({ data: { warehouseId: warehouse.id, code: "REC", name: "Receiving", type: "RECEIVING" } });
    const stock = await db!.stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "AVAILABLE", quantity: 10 } });

    try {
      const reserve = async () => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            return await db!.$transaction(async (tx) => {
              const snapshot = await tx.stockBalance.findUniqueOrThrow({ where: { id: stock.id } });
              if (snapshot.quantity < 7) return false;
              const updated = await tx.stockBalance.updateMany({
                where: { id: stock.id, version: snapshot.version, quantity: { gte: 7 } },
                data: { quantity: { decrement: 7 }, version: { increment: 1 } },
              });
              return updated.count === 1;
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 });
          } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034" || attempt === 2) throw error;
          }
        }
        throw new Error("Unreachable retry state");
      };

      const outcomes = await Promise.all([reserve(), reserve()]);
      expect(outcomes.filter(Boolean)).toHaveLength(1);
      expect(outcomes.filter(result => !result)).toHaveLength(1);
      const remaining = await db!.stockBalance.findUniqueOrThrow({ where: { id: stock.id } });
      expect(remaining.quantity).toBe(3);
      expect(remaining.version).toBe(stock.version + 1);
      expect(remaining.quantity).toBeGreaterThanOrEqual(0);
    } finally {
      await db!.stockBalance.deleteMany({ where: { warehouseId: warehouse.id } });
      await db!.warehouseLocation.deleteMany({ where: { warehouseId: warehouse.id } });
      await db!.warehouse.delete({ where: { id: warehouse.id } });
      await db!.product.delete({ where: { id: product.id } });
      await db!.supplier.delete({ where: { id: supplier.id } });
    }
  }, 30000);
});
