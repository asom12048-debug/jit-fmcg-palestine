import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const dataImage = z.string().max(1_600_000).refine((value) => /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value), "INVALID_IMAGE");
const schema = z.object({ warehouseId: z.string().min(1), recipientName: z.string().trim().min(2).max(100), paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "CREDIT"]), amountCollected: z.number().nonnegative(), signatureData: dataImage, proofImageData: dataImage, idempotencyKey: z.string().uuid(), items: z.array(z.object({ orderItemId: z.string(), deliveredQuantity: z.number().int().min(0), returnedQuantity: z.number().int().min(0), damagedQuantity: z.number().int().min(0) })).min(1) });

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]); const { orderId } = await context.params; const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const fulfillment = await transaction.orderFulfillment.findUnique({ where: { orderId }, include: { allocations: true } });
      if (fulfillment?.status === "DELIVERED") return { fulfillment, replayed: true as const };
      if (!fulfillment || fulfillment.warehouseId !== input.warehouseId || fulfillment.status !== "LOADED") throw new HttpError(409, "INVALID_STATE");
      const stop = await transaction.deliveryStop.findUnique({ where: { orderId }, include: { run: true, deliveredItems: true } }); if (!stop) throw new HttpError(404, "DELIVERY_STOP_NOT_FOUND");
      for (const [index, allocation] of fulfillment.allocations.entries()) {
        const line = input.items.find((item) => item.orderItemId === allocation.orderItemId);
        if (!line || line.deliveredQuantity + line.returnedQuantity + line.damagedQuantity !== allocation.pickedQuantity) throw new HttpError(400, "QUANTITY_MISMATCH");
        const loaded = await transaction.stockBalance.findFirst({ where: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "LOADED" } });
        const moved = await transaction.stockBalance.updateMany({ where: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "LOADED", quantity: { gte: allocation.pickedQuantity } }, data: { quantity: { decrement: allocation.pickedQuantity }, version: { increment: 1 } } });
        if (moved.count !== 1) throw new HttpError(409, "INSUFFICIENT_LOADED_STOCK");
        await transaction.stockMovement.create({ data: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "DELIVERY", bucket: "LOADED", quantity: -allocation.pickedQuantity, balanceBefore: loaded?.quantity ?? allocation.pickedQuantity, balanceAfter: (loaded?.quantity ?? allocation.pickedQuantity) - allocation.pickedQuantity, referenceType: "DELIVERY_STOP", referenceId: stop.id, idempotencyKey: `${input.idempotencyKey}:deliver:${index}`, actorId: session.user.id, reason: "تسليم موثق بالتوقيع والصورة" } });
        await transaction.deliveryItem.update({ where: { stopId_orderItemId: { stopId: stop.id, orderItemId: allocation.orderItemId } }, data: { deliveredQuantity: line.deliveredQuantity, returnedQuantity: line.returnedQuantity, damagedQuantity: line.damagedQuantity } });
      }
      const deliveredAt = new Date();
      await transaction.deliveryStop.update({ where: { id: stop.id }, data: { status: "DELIVERED", recipientName: input.recipientName, paymentMethod: input.paymentMethod, amountCollected: input.amountCollected, signatureData: input.signatureData, proofImageUrl: input.proofImageData, deliveredAt } });
      await transaction.deliveryRun.update({ where: { id: stop.runId }, data: { status: "CLOSED", closedAt: deliveredAt } });
      await transaction.order.update({ where: { id: orderId }, data: { status: "DELIVERED_PAID", deliveredAt } });
      const completed = await transaction.orderFulfillment.update({ where: { id: fulfillment.id }, data: { status: "DELIVERED" } });
      return { fulfillment: completed, stopId: stop.id, runId: stop.runId, deliveredAt, replayed: false as const };
    }, { isolationLevel: "Serializable" });
    return apiSuccess({ id: result.fulfillment.id, status: result.fulfillment.status, stopId: "stopId" in result ? result.stopId : null, runId: "runId" in result ? result.runId : null, deliveredAt: "deliveredAt" in result ? result.deliveredAt.toISOString() : null, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
