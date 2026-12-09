import { randomUUID } from "node:crypto";
import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { incrementStockBalance } from "@/lib/stock-balance";
import { z } from "zod";

const id = z.string().min(1).max(128);
const schema = z.object({ warehouseId: id, driverId: id, idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN"]);
    const { orderId } = await context.params;
    const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async tx => {
      const fulfillment = await tx.orderFulfillment.findUnique({ where: { orderId }, include: { allocations: { orderBy: { id: "asc" } } } });
      if (!fulfillment || fulfillment.warehouseId !== input.warehouseId) throw new HttpError(404, "FULFILLMENT_NOT_FOUND");
      if (fulfillment.status === "LOADED") {
        const stop = await tx.deliveryStop.findUnique({ where: { orderId }, include: { run: true } });
        if (!stop || stop.run.driverId !== input.driverId) throw new HttpError(409, "WAREHOUSE_LOAD_ASSIGNMENT_CONFLICT");
        return { fulfillment, runId: stop.runId, replayed: true };
      }
      if (fulfillment.status !== "PICKED") throw new HttpError(409, "INVALID_STATE");
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
      if (order.status !== "PENDING_PROCUREMENT" || order.shiftId) throw new HttpError(409, "ORDER_ASSIGNMENT_CONFLICT");
      if (!await tx.user.findFirst({ where: { id: input.driverId, role: "DRIVER" } })) throw new HttpError(400, "INVALID_DRIVER");
      // A single order item can be picked from multiple lots. A stop has one line per order item.
      const lines = new Map<string, { orderItemId: string; productId: string; loadedQuantity: number }>();
      for (const a of fulfillment.allocations) {
        const item = order.items.find(i => i.id === a.orderItemId);
        if (!item || item.productId !== a.productId || a.pickedQuantity <= 0) throw new HttpError(409, "INVALID_LOAD_QUANTITY");
        lines.set(item.id, { orderItemId: item.id, productId: item.productId, loadedQuantity: (lines.get(item.id)?.loadedQuantity ?? 0) + a.pickedQuantity });
      }
      if (!order.items.length || order.items.some(item => lines.get(item.id)?.loadedQuantity !== item.quantity)) throw new HttpError(409, "INVALID_LOAD_QUANTITY");
      const run = await tx.deliveryRun.create({ data: { number: `RUN-${randomUUID()}`, warehouseId: input.warehouseId, driverId: input.driverId, status: "LOADED", loadedById: session.user.id, loadedAt: new Date(), stops: { create: { orderId, sequence: 1, status: "LOADED", deliveredItems: { create: [...lines.values()] } } } } });
      for (const [index, a] of fulfillment.allocations.entries()) {
        const quantity = a.pickedQuantity;
        const where = { warehouseId: input.warehouseId, locationId: a.locationId, productId: a.productId, lotId: a.lotId, bucket: "PICKED" as const };
        const picked = await tx.stockBalance.findFirst({ where });
        if (!picked || picked.quantity < quantity) throw new HttpError(409, "INSUFFICIENT_PICKED_STOCK");
        const moved = await tx.stockBalance.updateMany({ where: { id: picked.id, version: picked.version, quantity: { gte: quantity } }, data: { quantity: { decrement: quantity }, version: { increment: 1 } } });
        if (moved.count !== 1) throw new HttpError(409, "INSUFFICIENT_PICKED_STOCK");
        const destination = await incrementStockBalance(tx, { ...where, bucket: "LOADED", quantity });
        const common = { warehouseId: input.warehouseId, locationId: a.locationId, productId: a.productId, lotId: a.lotId, type: "LOAD" as const, referenceType: "DELIVERY_RUN", referenceId: run.id, actorId: session.user.id, reason: "تحميل عهدة السائق" };
        await tx.stockMovement.createMany({ data: [
          { ...common, bucket: "PICKED", quantity: -quantity, balanceBefore: picked.quantity, balanceAfter: picked.quantity - quantity, idempotencyKey: `${input.idempotencyKey}:out:${index}` },
          { ...common, bucket: "LOADED", quantity, balanceBefore: destination.previousQuantity, balanceAfter: destination.previousQuantity + quantity, idempotencyKey: `${input.idempotencyKey}:in:${index}` },
        ] });
      }
      const completed = await tx.orderFulfillment.update({ where: { id: fulfillment.id }, data: { status: "LOADED" } });
      return { fulfillment: completed, runId: run.id, replayed: false };
    }, { isolationLevel: "Serializable" });
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, runId: result.runId, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
