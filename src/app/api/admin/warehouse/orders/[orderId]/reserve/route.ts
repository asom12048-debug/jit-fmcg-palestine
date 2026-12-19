import { apiErrorResponse, apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { isPrismaCode, withTransactionRetry } from "@/lib/prisma-errors";
import { incrementStockBalance } from "@/lib/stock-balance";
import { reserveViaUnifiedOrdersRoute, unifiedOrdersCutoverEnabled } from "@/modules/inventory/infrastructure/unified-orders-route-cutover";
import { z } from "zod";

const id = z.string().cuid();
const inputSchema = z.object({ warehouseId: id, idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE");
    const { orderId: rawOrderId } = await context.params;
    const orderId = id.parse(rawOrderId);
    const input = inputSchema.parse(await request.json());
    // Exactly one writer per request. Unified mode fails closed and never falls back.
    if (unifiedOrdersCutoverEnabled()) return reserveViaUnifiedOrdersRoute(request, { orderId, warehouseId: input.warehouseId, actorId: session.user.id, idempotencyKey: input.idempotencyKey });
    // Existing production writer remains the default until the migration and parity gates pass.
    let result;
    try {
      result = await withTransactionRetry(() => prisma.$transaction(async transaction => {
        const existing = await transaction.orderFulfillment.findUnique({ where: { orderId }, select: { id: true, orderId: true, warehouseId: true, status: true } });
        if (existing) {
          if (existing.warehouseId !== input.warehouseId) throw new HttpError(409, "RESERVATION_WAREHOUSE_CONFLICT");
          return { fulfillment: existing, replayed: true as const };
        }
        const order = await transaction.order.findUnique({ where: { id: orderId }, select: { id: true, status: true, items: { select: { id: true, productId: true, quantity: true, product: { select: { name: true } } } } } });
        if (!order) throw new HttpError(404, "ORDER_NOT_FOUND");
        if (order.status !== "PENDING_PROCUREMENT") throw new HttpError(409, "INVALID_STATE");
        const warehouse = await transaction.warehouse.findFirst({ where: { id: input.warehouseId, status: "ACTIVE" }, select: { id: true } });
        if (!warehouse) throw new HttpError(400, "INVALID_WAREHOUSE");
        const planned: { orderItemId: string; productId: string; locationId: string; lotId: string | null; quantity: number; balanceId: string; before: number; version: number }[] = [];
        for (const item of order.items) {
          let remaining = item.quantity;
          const balances = await transaction.stockBalance.findMany({
            where: { warehouseId: input.warehouseId, productId: item.productId, bucket: "AVAILABLE", quantity: { gt: 0 }, OR: [{ lotId: null }, { lot: { isBlocked: false, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } }] },
            select: { id: true, locationId: true, productId: true, lotId: true, quantity: true, version: true, lot: { select: { expiresAt: true } } },
            orderBy: [{ lot: { expiresAt: "asc" } }, { updatedAt: "asc" }],
          });
          for (const balance of balances) {
            if (remaining <= 0) break;
            const quantity = Math.min(remaining, balance.quantity);
            planned.push({ orderItemId: item.id, productId: item.productId, locationId: balance.locationId, lotId: balance.lotId, quantity, balanceId: balance.id, before: balance.quantity, version: balance.version });
            remaining -= quantity;
          }
          if (remaining > 0) return { shortage: true as const, productName: item.product.name };
        }
        const fulfillment = await transaction.orderFulfillment.create({ data: { orderId, warehouseId: input.warehouseId, status: "RESERVED", reservedById: session.user.id, reservedAt: new Date() }, select: { id: true, status: true, warehouseId: true } });
        for (const [index, allocation] of planned.entries()) {
          const source = await transaction.stockBalance.updateMany({ where: { id: allocation.balanceId, warehouseId: input.warehouseId, version: allocation.version, quantity: { gte: allocation.quantity } }, data: { quantity: { decrement: allocation.quantity }, version: { increment: 1 } } });
          if (source.count !== 1) throw new HttpError(409, "INSUFFICIENT_STOCK");
          const destination = await incrementStockBalance(transaction, { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED", quantity: allocation.quantity });
          await transaction.fulfillmentAllocation.create({ data: { fulfillmentId: fulfillment.id, orderItemId: allocation.orderItemId, productId: allocation.productId, locationId: allocation.locationId, lotId: allocation.lotId, reservedQuantity: allocation.quantity } });
          await transaction.stockMovement.createMany({ data: [
            { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "RESERVATION", bucket: "AVAILABLE", quantity: -allocation.quantity, balanceBefore: allocation.before, balanceAfter: allocation.before - allocation.quantity, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:out:${index}`, actorId: session.user.id, reason: "حجز طلب" },
            { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "RESERVATION", bucket: "RESERVED", quantity: allocation.quantity, balanceBefore: destination.previousQuantity, balanceAfter: destination.previousQuantity + allocation.quantity, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:in:${index}`, actorId: session.user.id, reason: "حجز طلب" },
          ] });
        }
        return { fulfillment, replayed: false as const };
      }, { isolationLevel: "Serializable" }));
    } catch (error) {
      if (isPrismaCode(error, "P2034")) return apiErrorResponse(409, "RESERVATION_CONFLICT_RETRY", { request });
      throw error;
    }
    if ("shortage" in result) return apiErrorResponse(409, "INSUFFICIENT_STOCK", { details: { productName: result.productName }, request });
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
