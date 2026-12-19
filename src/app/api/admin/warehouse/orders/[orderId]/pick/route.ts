import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { isPrismaCode, withTransactionRetry } from "@/lib/prisma-errors";
import { incrementStockBalance } from "@/lib/stock-balance";
import { assertWarehouseOperationReplay } from "@/modules/inventory/infrastructure/warehouse-operation-replay";
import { z } from "zod";

const id = z.string().cuid();
const schema = z.object({ warehouseId: id, idempotencyKey: z.string().uuid() }).strict();
const fulfillmentSelect = { id: true, warehouseId: true, status: true, allocations: { select: { id: true, locationId: true, productId: true, lotId: true, reservedQuantity: true, pickedQuantity: true }, orderBy: { id: "asc" } } } as const;

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE");
    const { orderId: rawOrderId } = await context.params;
    const orderId = id.parse(rawOrderId);
    const input = schema.parse(await request.json());
    let result;
    try {
      result = await withTransactionRetry(() => prisma.$transaction(async transaction => {
        const fulfillment = await transaction.orderFulfillment.findUnique({ where: { orderId }, select: fulfillmentSelect });
        if (!fulfillment || fulfillment.warehouseId !== input.warehouseId) throw new HttpError(404, "FULFILLMENT_NOT_FOUND");
        if (fulfillment.status === "PICKED") {
          try {
            await assertWarehouseOperationReplay(transaction, { operation: 'PICK', orderId, actorId: session.user.id, idempotencyKey: input.idempotencyKey, allocationCount: fulfillment.allocations.length });
          } catch { throw new HttpError(409, "PICK_IDEMPOTENCY_CONFLICT"); }
          return { fulfillment, replayed: true as const };
        }
        if (fulfillment.status !== "RESERVED" && fulfillment.status !== "PICKING") throw new HttpError(409, "INVALID_STATE");
        const started = await transaction.orderFulfillment.updateMany({ where: { id: fulfillment.id, warehouseId: input.warehouseId, status: fulfillment.status }, data: { status: "PICKING" } });
        if (started.count !== 1) throw new HttpError(409, "PICK_STATE_CHANGED");
        for (const [index, allocation] of fulfillment.allocations.entries()) {
          const remaining = allocation.reservedQuantity - allocation.pickedQuantity;
          if (remaining <= 0) continue;
          const reserved = await transaction.stockBalance.findFirst({ where: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED" }, select: { id: true, quantity: true, version: true } });
          if (!reserved) throw new HttpError(409, "INSUFFICIENT_RESERVED_STOCK");
          const source = await transaction.stockBalance.updateMany({ where: { id: reserved.id, version: reserved.version, quantity: { gte: remaining } }, data: { quantity: { decrement: remaining }, version: { increment: 1 } } });
          if (source.count !== 1) throw new HttpError(409, "INSUFFICIENT_RESERVED_STOCK");
          const destination = await incrementStockBalance(transaction, { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "PICKED", quantity: remaining });
          const changed = await transaction.fulfillmentAllocation.updateMany({ where: { id: allocation.id, fulfillmentId: fulfillment.id, pickedQuantity: allocation.pickedQuantity }, data: { pickedQuantity: { increment: remaining } } });
          if (changed.count !== 1) throw new HttpError(409, "PICK_STATE_CHANGED");
          await transaction.stockMovement.createMany({ data: [
            { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "PICK", bucket: "RESERVED", quantity: -remaining, balanceBefore: reserved.quantity, balanceAfter: reserved.quantity - remaining, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:out:${index}`, actorId: session.user.id, reason: "تجهيز طلب" },
            { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "PICK", bucket: "PICKED", quantity: remaining, balanceBefore: destination.previousQuantity, balanceAfter: destination.previousQuantity + remaining, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:in:${index}`, actorId: session.user.id, reason: "تجهيز طلب" },
          ] });
        }
        const completed = await transaction.orderFulfillment.updateMany({ where: { id: fulfillment.id, warehouseId: input.warehouseId, status: "PICKING" }, data: { status: "PICKED", pickedById: session.user.id, pickedAt: new Date() } });
        if (completed.count !== 1) throw new HttpError(409, "PICK_STATE_CHANGED");
        return { fulfillment: { id: fulfillment.id, status: "PICKED" as const }, replayed: false as const };
      }, { isolationLevel: "Serializable" }));
    } catch (error) {
      if (isPrismaCode(error, "P2034")) throw new HttpError(409, "PICK_CONFLICT_RETRY");
      throw error;
    }
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
