import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { withTransactionRetry } from "@/lib/prisma-errors";

const enabled = process.env.RUN_DB_TESTS === "true";
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Dedicated local PostgreSQL _test database required");
  return url.href;
}
const database = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase(), max: 8 }) }) : undefined;
const db = () => database!;

(enabled ? describe : describe.skip)("TX-01 complete PostgreSQL rollback", () => {
  afterAll(async () => { await database?.$disconnect(); });
  it("rolls back stock balances and movements when the transaction fails after writing both", async () => {
    const tag = randomUUID();
    const supplier = await db().supplier.create({ data: { name: tag } });
    const product = await db().product.create({ data: { sku: tag, name: "TX rollback product", category: "Test", unitSize: "Unit", supplierId: supplier.id, wholesalePrice: 1 } });
    const warehouse = await db().warehouse.create({ data: { code: tag, name: "TX rollback warehouse", city: "Test" } });
    const location = await db().warehouseLocation.create({ data: { warehouseId: warehouse.id, code: "REC", name: "Receiving", type: "RECEIVING" } });
    const admin = await db().user.create({ data: { role: "ADMIN", name: "TX rollback admin", email: `admin-${tag}@test.invalid`, passwordHash: "fixture-only" } });
    const balance = await db().stockBalance.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "AVAILABLE", quantity: 10 } });
    const movementKey = randomUUID();
    const injectedFailure = new Error("TX01_INJECTED_FAILURE");
    await expect(db().$transaction(async tx => {
      await tx.stockBalance.update({ where: { id: balance.id }, data: { quantity: { decrement: 4 }, version: { increment: 1 } } });
      await tx.stockMovement.create({ data: { warehouseId: warehouse.id, locationId: location.id, productId: product.id, bucket: "AVAILABLE", type: "RESERVATION", quantity: -4, balanceBefore: 10, balanceAfter: 6, referenceType: "ORDER", referenceId: `tx01-${tag}`, actorId: admin.id, reason: "Rollback regression", idempotencyKey: movementKey } });
      throw injectedFailure;
    }, { isolationLevel: "Serializable" })).rejects.toBe(injectedFailure);
    const after = await db().stockBalance.findUniqueOrThrow({ where: { id: balance.id } });
    expect(after.quantity).toBe(10);
    expect(after.version).toBe(balance.version);
    expect(await db().stockMovement.count({ where: { idempotencyKey: movementKey } })).toBe(0);
  }, 30000);
});
