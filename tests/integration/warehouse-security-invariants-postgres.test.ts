import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const run = process.env.RUN_DB_TESTS === "true";
const describeDb = run ? describe : describe.skip;
const connectionString = process.env.DATABASE_URL ?? "postgresql://invalid";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
let supplierId = "";
let productId = "";
let warehouseId = "";
let locationId = "";
let lotId = "";
let actorId = "";

async function rejects(statement: () => Promise<unknown>) {
  await expect(statement()).rejects.toThrow();
}

describeDb("PostgreSQL warehouse security invariants", () => {
  beforeAll(async () => {
    await db.$queryRaw`SELECT 1`;
    const actor = await db.user.create({ data: { email: `warehouse-security-${suffix}@jit.ps`, name: "Warehouse security test", passwordHash: "not-used", role: "ADMIN" } });
    actorId = actor.id;
    const supplier = await db.supplier.create({ data: { name: `Supplier ${suffix}` } });
    supplierId = supplier.id;
    const product = await db.product.create({ data: { sku: `SEC-${suffix}`, name: "Security product", category: "test", unitSize: "1", supplierId, wholesalePrice: 10 } });
    productId = product.id;
    const warehouse = await db.warehouse.create({ data: { code: `S${Date.now()}`, name: "Security warehouse", city: "Test" } });
    warehouseId = warehouse.id;
    const location = await db.warehouseLocation.create({ data: { warehouseId, code: "REC", name: "Receiving", type: "RECEIVING" } });
    locationId = location.id;
    const lot = await db.inventoryLot.create({ data: { warehouseId, productId, lotNumber: `LOT-${suffix}`, unitCost: 10 } });
    lotId = lot.id;
  });

  afterAll(async () => {
    if (warehouseId) {
      await db.stockMovement.deleteMany({ where: { warehouseId } });
      await db.stockBalance.deleteMany({ where: { warehouseId } });
      await db.cycleCountLine.deleteMany({ where: { cycleCount: { warehouseId } } });
      await db.cycleCount.deleteMany({ where: { warehouseId } });
      await db.goodsReceiptItem.deleteMany({ where: { receipt: { warehouseId } } });
      await db.goodsReceipt.deleteMany({ where: { warehouseId } });
      await db.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { warehouseId } } });
      await db.purchaseOrder.deleteMany({ where: { warehouseId } });
      await db.inventoryLot.deleteMany({ where: { warehouseId } });
      await db.warehouseLocation.deleteMany({ where: { warehouseId } });
      await db.warehouse.deleteMany({ where: { id: warehouseId } });
    }
    if (productId) await db.product.deleteMany({ where: { id: productId } });
    if (supplierId) await db.supplier.deleteMany({ where: { id: supplierId } });
    if (actorId) await db.user.deleteMany({ where: { id: actorId } });
    await db.$disconnect();
  });

  it("rejects negative stock balances", async () => {
    await rejects(() => db.stockBalance.create({ data: { warehouseId, locationId, productId, lotId, bucket: "AVAILABLE", quantity: -1 } }));
  });

  it("rejects invalid stock movement arithmetic", async () => {
    await rejects(() => db.stockMovement.create({ data: { warehouseId, locationId, productId, lotId, type: "ADJUSTMENT_IN", bucket: "AVAILABLE", quantity: 5, balanceBefore: 10, balanceAfter: 14, referenceType: "TEST", referenceId: suffix, idempotencyKey: `bad-movement-${suffix}`, actorId, reason: "constraint test" } }));
  });

  it("rejects invalid purchase order item quantities and costs", async () => {
    const po = await db.purchaseOrder.create({ data: { number: `PO-SEC-${suffix}`, supplierId, warehouseId, createdById: actorId } });
    await rejects(() => db.purchaseOrderItem.create({ data: { purchaseOrderId: po.id, productId, orderedQuantity: 1, receivedQuantity: 2, unitCost: 10 } }));
    await rejects(() => db.purchaseOrderItem.create({ data: { purchaseOrderId: po.id, productId, orderedQuantity: 1, receivedQuantity: 0, unitCost: -1 } }));
  });

  it("rejects empty and unjustified goods receipt lines", async () => {
    const po = await db.purchaseOrder.create({ data: { number: `PO-GR-${suffix}`, supplierId, warehouseId, createdById: actorId } });
    const receipt = await db.goodsReceipt.create({ data: { number: `GR-SEC-${suffix}`, purchaseOrderId: po.id, warehouseId, receivingLocationId: locationId, idempotencyKey: `gr-${suffix}`, createdById: actorId } });
    await rejects(() => db.goodsReceiptItem.create({ data: { receiptId: receipt.id, productId, lotId, acceptedQuantity: 0, rejectedQuantity: 0, unitCost: 10 } }));
    await rejects(() => db.goodsReceiptItem.create({ data: { receiptId: receipt.id, productId, lotId, acceptedQuantity: 0, rejectedQuantity: 1, unitCost: 10, rejectionReason: "   " } }));
  });

  it("rejects invalid cycle count quantities and variance arithmetic", async () => {
    const count = await db.cycleCount.create({ data: { number: `CC-SEC-${suffix}`, warehouseId, createdById: actorId } });
    await rejects(() => db.cycleCountLine.create({ data: { cycleCountId: count.id, locationId, productId, lotId, systemQuantity: -1 } }));
    await rejects(() => db.cycleCountLine.create({ data: { cycleCountId: count.id, locationId, productId, lotId, systemQuantity: 10, countedQuantity: 8, variance: -1 } }));
  });
});
