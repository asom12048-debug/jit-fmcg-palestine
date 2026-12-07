import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const lineSchema = z.object({ productId: z.string().min(1), lotNumber: z.string().trim().min(1).max(80), expiresAt: z.string().optional(), acceptedQuantity: z.number().int().min(0), rejectedQuantity: z.number().int().min(0), unitCost: z.number().nonnegative(), rejectionReason: z.string().max(250).optional() }).refine(v => v.acceptedQuantity + v.rejectedQuantity > 0, "EMPTY_LINE").refine(v => v.rejectedQuantity === 0 || Boolean(v.rejectionReason?.trim()), "REJECTION_REASON_REQUIRED");
const schema = z.object({ supplierId: z.string().min(1), warehouseId: z.string().min(1), receivingLocationId: z.string().min(1), supplierDocumentNumber: z.string().trim().min(1).max(80), notes: z.string().max(500).optional(), idempotencyKey: z.string().uuid(), lines: z.array(lineSchema).min(1).max(100) });

export async function POST(request: Request) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]); const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.goodsReceipt.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return existing;
      const location = await tx.warehouseLocation.findFirst({ where: { id: input.receivingLocationId, warehouseId: input.warehouseId, type: "RECEIVING", isActive: true } });
      if (!location) throw new HttpError(400, "INVALID_RECEIVING_LOCATION");
      const supplier = await tx.supplier.findUnique({ where: { id: input.supplierId } });
      if (!supplier) throw new HttpError(400, "INVALID_SUPPLIER");
      const number = `GR-${Date.now()}`;
      const po = await tx.purchaseOrder.create({ data: { number: `PO-AUTO-${Date.now()}`, supplierId: input.supplierId, warehouseId: input.warehouseId, status: "RECEIVED", notes: input.notes || null, createdById: session.user.id, approvedById: session.user.id, approvedAt: new Date(), items: { create: input.lines.map(line => ({ productId: line.productId, orderedQuantity: line.acceptedQuantity + line.rejectedQuantity, receivedQuantity: line.acceptedQuantity, unitCost: line.unitCost })) } } });
      const receipt = await tx.goodsReceipt.create({ data: { number, supplierDocumentNumber: input.supplierDocumentNumber, purchaseOrderId: po.id, warehouseId: input.warehouseId, receivingLocationId: location.id, status: "POSTED", idempotencyKey: input.idempotencyKey, createdById: session.user.id, postedById: session.user.id, postedAt: new Date() } });
      for (const [index, line] of input.lines.entries()) {
        const product = await tx.product.findFirst({ where: { id: line.productId, supplierId: input.supplierId, isActive: true } });
        if (!product) throw new HttpError(400, "PRODUCT_SUPPLIER_MISMATCH");
        const lot = await tx.inventoryLot.upsert({ where: { warehouseId_productId_lotNumber: { warehouseId: input.warehouseId, productId: line.productId, lotNumber: line.lotNumber } }, update: { expiresAt: line.expiresAt ? new Date(line.expiresAt) : null, unitCost: line.unitCost }, create: { warehouseId: input.warehouseId, productId: line.productId, lotNumber: line.lotNumber, expiresAt: line.expiresAt ? new Date(line.expiresAt) : null, unitCost: line.unitCost } });
        await tx.goodsReceiptItem.create({ data: { receiptId: receipt.id, productId: line.productId, lotId: lot.id, acceptedQuantity: line.acceptedQuantity, rejectedQuantity: line.rejectedQuantity, rejectionReason: line.rejectionReason || null, unitCost: line.unitCost } });
        if (line.acceptedQuantity > 0) {
          const key = { locationId_productId_lotId_bucket: { locationId: location.id, productId: line.productId, lotId: lot.id, bucket: "AVAILABLE" as const } };
          const before = await tx.stockBalance.findUnique({ where: key }); const balanceBefore = before?.quantity ?? 0; const balanceAfter = balanceBefore + line.acceptedQuantity;
          await tx.stockBalance.upsert({ where: key, update: { quantity: { increment: line.acceptedQuantity }, version: { increment: 1 } }, create: { warehouseId: input.warehouseId, locationId: location.id, productId: line.productId, lotId: lot.id, bucket: "AVAILABLE", quantity: line.acceptedQuantity } });
          await tx.stockMovement.create({ data: { warehouseId: input.warehouseId, locationId: location.id, productId: line.productId, lotId: lot.id, type: "PURCHASE_RECEIPT", bucket: "AVAILABLE", quantity: line.acceptedQuantity, balanceBefore, balanceAfter, referenceType: "GOODS_RECEIPT", referenceId: receipt.id, idempotencyKey: `${input.idempotencyKey}:${index}`, actorId: session.user.id, reason: "استلام مورد معتمد" } });
        }
      }
      return receipt;
    }, { isolationLevel: "Serializable" });
    return Response.json({ id: result.id, number: result.number }, { status: 201 });
  } catch (error) { return apiError(error); }
}
