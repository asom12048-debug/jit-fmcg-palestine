import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ orderId: z.string(), cashCollected: z.coerce.number().nonnegative() });

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const order = await transaction.order.findUnique({ where: { id: input.orderId }, include: { shift: true } });
      if (!order || !order.shift || order.shift.driverId !== session.user.id) throw new HttpError(404, "ORDER_NOT_ASSIGNED");
      if (order.status !== "LOADED_ON_VEHICLE" || order.shift.status !== "OPEN") throw new HttpError(409, "ORDER_OR_SHIFT_CLOSED");
      if (!D(input.cashCollected).eq(order.finalPayableCod)) throw new HttpError(400, "CASH_MUST_EQUAL_COD");
      const earned = await transaction.cashbackLedger.findFirst({ where: { orderId: order.id, type: "EARNED" } });
      if (earned) throw new HttpError(409, "DELIVERY_ALREADY_CREDITED");
      await transaction.order.update({ where: { id: order.id }, data: { status: "DELIVERED_PAID", deliveredAt: new Date() } });
      await transaction.driverShift.update({ where: { id: order.shiftId! }, data: { totalCollectedCash: { increment: order.finalPayableCod }, currentCashInHand: { increment: order.finalPayableCod } } });
      if (order.totalCashbackEarned.gt(0)) {
        await transaction.cashbackLedger.create({ data: { retailerId: order.retailerId, orderId: order.id, type: "EARNED", amount: order.totalCashbackEarned } });
        await transaction.retailerStore.update({ where: { id: order.retailerId }, data: { cashbackBalance: { increment: order.totalCashbackEarned } } });
      }
      return { orderId: order.id, status: "DELIVERED_PAID" as const };
    });
    return apiSuccess(result, { request });
  } catch (error) {
    return apiError(error, request);
  }
}
