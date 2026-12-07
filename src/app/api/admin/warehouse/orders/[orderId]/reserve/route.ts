import { apiErrorResponse, apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const inputSchema = z.object({ warehouseId: z.string().min(1), idempotencyKey: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]); const { orderId } = await context.params; const input = inputSchema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.orderFulfillment.findUnique({ where: { orderId }, include: { allocations: true } });
      if (existing) return { fulfillment: existing, replayed: true as const };
      const order = await transaction.order.findUnique({ where: { id: orderId }, include: { items: { include: { product: true } } } });
      if (!order) throw new HttpError(404, "ORDER_NOT_FOUND");
      if (order.status !== "PENDING_PROCUREMENT") throw new HttpError(409, "INVALID_STATE");
      const warehouse = await transaction.warehouse.findFirst({ where: { id: input.warehouseId, status: "ACTIVE" } });
      if (!warehouse) throw new HttpError(400, "INVALID_WAREHOUSE");
      const planned: { orderItemId: string; productId: string; locationId: string; lotId: string | null; quantity: number; before: number }[] = [];
      for (const item of order.items) {
        let remaining = item.quantity;
        const balances = await transaction.stockBalance.findMany({ where: { warehouseId: input.warehouseId, productId: item.productId, bucket: "AVAILABLE", quantity: { gt: 0 }, OR: [{ lotId: null }, { lot: { isBlocked: false, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } }] }, include: { lot: true }, orderBy: [{ lot: { expiresAt: "asc" } }, { updatedAt: "asc" }] });
        for (const balance of balances) { if (remaining <= 0) break; const quantity = Math.min(remaining, balance.quantity); planned.push({ orderItemId: item.id, productId: item.productId, locationId: balance.locationId, lotId: balance.lotId, quantity, before: balance.quantity }); remaining -= quantity; }
        if (remaining > 0) return { shortage: true as const, productName: item.product.name };
      }
      const fulfillment = await transaction.orderFulfillment.create({ data: { orderId, warehouseId: input.warehouseId, status: "RESERVED", reservedById: session.user.id, reservedAt: new Date() } });
      for (const [index, allocation] of planned.entries()) {
        const source = await transaction.stockBalance.updateMany({ where: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "AVAILABLE", quantity: { gte: allocation.quantity } }, data: { quantity: { decrement: allocation.quantity }, version: { increment: 1 } } });
        if (source.count !== 1) throw new HttpError(409, "INSUFFICIENT_STOCK");
        const destinationKey = { locationId_productId_lotId_bucket: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED" as const } };
        const destinationBefore = await transaction.stockBalance.findUnique({ where: destinationKey });
        await transaction.stockBalance.upsert({ where: destinationKey, update: { quantity: { increment: allocation.quantity }, version: { increment: 1 } }, create: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED", quantity: allocation.quantity } });
        await transaction.fulfillmentAllocation.create({ data: { fulfillmentId: fulfillment.id, orderItemId: allocation.orderItemId, productId: allocation.productId, locationId: allocation.locationId, lotId: allocation.lotId, reservedQuantity: allocation.quantity } });
        await transaction.stockMovement.createMany({ data: [{ warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "RESERVATION", bucket: "AVAILABLE", quantity: -allocation.quantity, balanceBefore: allocation.before, balanceAfter: allocation.before - allocation.quantity, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:out:${index}`, actorId: session.user.id, reason: "حجز طلب" }, { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "RESERVATION", bucket: "RESERVED", quantity: allocation.quantity, balanceBefore: destinationBefore?.quantity ?? 0, balanceAfter: (destinationBefore?.quantity ?? 0) + allocation.quantity, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:in:${index}`, actorId: session.user.id, reason: "حجز طلب" }] });
      }
      return { fulfillment, replayed: false as const };
    }, { isolationLevel: "Serializable" });
    if ("shortage" in result) return apiErrorResponse(409, "INSUFFICIENT_STOCK", { details: { productName: result.productName }, request });
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
