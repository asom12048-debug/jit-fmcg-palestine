import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ warehouseId: z.string().min(1), idempotencyKey: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN", "ACCOUNTANT"]); const { orderId } = await context.params; const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async tx => {
      const fulfillment = await tx.orderFulfillment.findUnique({ where: { orderId }, include: { allocations: true } });
      if (!fulfillment || fulfillment.warehouseId !== input.warehouseId) throw new HttpError(404, "FULFILLMENT_NOT_FOUND");
      if (fulfillment.status === "PICKED") return fulfillment;
      if (fulfillment.status !== "RESERVED" && fulfillment.status !== "PICKING") throw new HttpError(409, "INVALID_STATE");
      await tx.orderFulfillment.update({ where: { id: fulfillment.id }, data: { status: "PICKING" } });
      for (const [index, allocation] of fulfillment.allocations.entries()) {
        const remaining = allocation.reservedQuantity - allocation.pickedQuantity; if (remaining <= 0) continue;
        const reserved = await tx.stockBalance.findFirst({ where: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED" } });
        const source = await tx.stockBalance.updateMany({ where: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "RESERVED", quantity: { gte: remaining } }, data: { quantity: { decrement: remaining }, version: { increment: 1 } } });
        if (source.count !== 1) throw new HttpError(409, "INSUFFICIENT_RESERVED_STOCK");
        const key = { locationId_productId_lotId_bucket: { locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "PICKED" as const } };
        const before = await tx.stockBalance.findUnique({ where: key });
        await tx.stockBalance.upsert({ where: key, update: { quantity: { increment: remaining }, version: { increment: 1 } }, create: { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, bucket: "PICKED", quantity: remaining } });
        await tx.fulfillmentAllocation.update({ where: { id: allocation.id }, data: { pickedQuantity: { increment: remaining } } });
        await tx.stockMovement.createMany({ data: [
          { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "PICK", bucket: "RESERVED", quantity: -remaining, balanceBefore: reserved?.quantity ?? remaining, balanceAfter: (reserved?.quantity ?? remaining) - remaining, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:out:${index}`, actorId: session.user.id, reason: "تجهيز طلب" },
          { warehouseId: input.warehouseId, locationId: allocation.locationId, productId: allocation.productId, lotId: allocation.lotId, type: "PICK", bucket: "PICKED", quantity: remaining, balanceBefore: before?.quantity ?? 0, balanceAfter: (before?.quantity ?? 0) + remaining, referenceType: "ORDER", referenceId: orderId, idempotencyKey: `${input.idempotencyKey}:in:${index}`, actorId: session.user.id, reason: "تجهيز طلب" },
        ] });
      }
      return tx.orderFulfillment.update({ where: { id: fulfillment.id }, data: { status: "PICKED", pickedById: session.user.id, pickedAt: new Date() } });
    }, { isolationLevel: "Serializable" });
    return Response.json({ id: result.id, status: result.status });
  } catch (error) { return apiError(error); }
}
