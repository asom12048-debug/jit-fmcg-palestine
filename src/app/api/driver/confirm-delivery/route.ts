import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { securityAudit } from "@/lib/security-audit";
import { z } from "zod";

const schema = z.object({ orderId: z.string().min(1).max(128), cashCollected: z.coerce.number().nonnegative(), idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const key = `delivery:${input.idempotencyKey}`;
      const replay = await transaction.cashTransaction.findUnique({ where: { idempotencyKey: key } });
      if (replay) {
        const order = await transaction.order.findUnique({ where: { id: input.orderId }, include: { shift: true } });
        if (!order?.shift || order.shift.driverId !== session.user.id || replay.shiftId !== order.shiftId || replay.type !== "DELIVERY_COLLECTION" || !D(replay.amount).eq(input.cashCollected)) throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
        return { orderId: order.id, status: order.status, replayed: true as const };
      }
      const order = await transaction.order.findUnique({ where: { id: input.orderId }, include: { shift: true } });
      if (!order || !order.shift || order.shift.driverId !== session.user.id) throw new HttpError(404, "ORDER_NOT_ASSIGNED");
      if (order.status !== "LOADED_ON_VEHICLE" || order.shift.status !== "OPEN") throw new HttpError(409, "ORDER_OR_SHIFT_CLOSED");
      if (!D(input.cashCollected).eq(order.finalPayableCod)) throw new HttpError(400, "CASH_MUST_EQUAL_COD");
      const delivered = await transaction.order.updateMany({ where: { id: order.id, status: "LOADED_ON_VEHICLE", shiftId: order.shiftId }, data: { status: "DELIVERED_PAID", deliveredAt: new Date() } });
      if (delivered.count !== 1) throw new HttpError(409, "DELIVERY_STATE_CHANGED");
      await transaction.driverShift.update({ where: { id: order.shiftId! }, data: { totalCollectedCash: { increment: order.finalPayableCod }, currentCashInHand: { increment: order.finalPayableCod } } });
      await transaction.cashTransaction.create({ data: { shiftId: order.shiftId!, type: "DELIVERY_COLLECTION", amount: input.cashCollected, idempotencyKey: key, notes: `order:${order.id}` } });
      if (order.totalCashbackEarned.gt(0)) {
        await transaction.cashbackLedger.create({ data: { retailerId: order.retailerId, orderId: order.id, type: "EARNED", amount: order.totalCashbackEarned } });
        await transaction.retailerStore.update({ where: { id: order.retailerId }, data: { cashbackBalance: { increment: order.totalCashbackEarned } } });
      }
      return { orderId: order.id, status: "DELIVERED_PAID" as const, replayed: false as const };
    }, { isolationLevel: "Serializable" });
    securityAudit(request, { action: "DELIVERY_COLLECTION", result: result.replayed ? "REPLAY" : "SUCCESS", actorId: session.user.id, actorRole: session.user.role, resourceType: "Order", resourceId: result.orderId, metadata: { amount: input.cashCollected } });
    return apiSuccess(result, { request });
  } catch (error) { return apiError(error, request); }
}
