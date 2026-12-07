import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ warehouseId: z.string().min(1), driverId: z.string().min(1), idempotencyKey: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]); const { orderId } = await context.params; const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const fulfillment = await transaction.orderFulfillment.findUnique({ where: { orderId }, include: { allocations: { include: { orderItem: true } } } });
      if (!fulfillment || fulfillment.warehouseId !== input.warehouseId) throw new HttpError(404, "FULFILLMENT_NOT_FOUND");
      if (fulfillment.status === "LOADED") return { fulfillment, replayed: true as const };
      if (fulfillment.status !== "PICKED") throw new HttpError(409, "INVALID_STATE");
      const driver = await transaction.user.findFirst({ where: { id: input.driverId, role: "DRIVER" } }); if (!driver) throw new HttpError(400, "INVALID_DRIVER");
      const run = await transaction.deliveryRun.create({ data: { number: `RUN-${Date.now()}`, warehouseId: input.warehouseId, driverId: input.driverId, status: "LOADED", loadedById: session.user.id, loadedAt: new Date(), stops: { create: { orderId, sequence: 1, status: "LOADED", deliveredItems: { create: fulfillment.allocations.map((allocation) => ({ orderItemId: allocation.orderItemId, productId: allocation.productId, loadedQuantity: allocation.pickedQuantity })) } } } } });
      for (const [index, allocation] of fulfillment.allocations.entries()) {
        const quantity = allocation.pickedQuantity;
        const picked = await transaction.stockBalance.findFirst({ where: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "PICKED" } });
        const moved = await transaction.stockBalance.updateMany({ where: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "PICKED", quantity: { gte: quantity } }, data: { quantity: { decrement: quantity }, version: { increment: 1 } } });
        if (moved.count !== 1) throw new HttpError(409, "INSUFFICIENT_PICKED_STOCK");
        const key = { locationId_productId_lotId_bucket: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "LOADED" as const } };
        const before = await transaction.stockBalance.findUnique({ where: key });
        await transaction.stockBalance.upsert({ where: key, update: { quantity: { increment: quantity }, version: { increment: 1 } }, create: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "LOADED", quantity } });
        await transaction.stockMovement.createMany({ data: [{ warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "LOAD", bucket: "PICKED", quantity: -quantity, balanceBefore: picked?.quantity ?? quantity, balanceAfter: (picked?.quantity ?? quantity) - quantity, referenceType: "DELIVERY_RUN", referenceId: run.id, idempotencyKey: `${input.idempotencyKey}:out:${index}`, actorId: session.user.id, reason: "تحميل عهدة السائق" }, { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "LOAD", bucket: "LOADED", quantity, balanceBefore: before?.quantity ?? 0, balanceAfter: (before?.quantity ?? 0) + quantity, referenceType: "DELIVERY_RUN", referenceId: run.id, idempotencyKey: `${input.idempotencyKey}:in:${index}`, actorId: session.user.id, reason: "تحميل عهدة السائق" }] });
      }
      const completed = await transaction.orderFulfillment.update({ where: { id: fulfillment.id }, data: { status: "LOADED" } });
      return { fulfillment: completed, runId: run.id, replayed: false as const };
    }, { isolationLevel: "Serializable" });
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, runId: "runId" in result ? result.runId : null, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
