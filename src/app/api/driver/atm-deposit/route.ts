import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ shiftId: z.string(), amount: z.coerce.number().positive(), receiptImageUrl: z.string().url() });

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const shift = await prisma.$transaction(async (transaction) => {
      const current = await transaction.driverShift.findUnique({ where: { id: input.shiftId } });
      if (!current || current.driverId !== session.user.id || current.status !== "OPEN") throw new HttpError(409, "SHIFT_NOT_OPEN");
      if (D(input.amount).gt(current.currentCashInHand)) throw new HttpError(400, "DEPOSIT_EXCEEDS_CASH");
      await transaction.cashTransaction.create({ data: { shiftId: current.id, type: "ATM_DEPOSIT", amount: input.amount, receiptImageUrl: input.receiptImageUrl } });
      return transaction.driverShift.update({ where: { id: current.id }, data: { totalAtmDeposits: { increment: input.amount }, currentCashInHand: { decrement: input.amount } } });
    });
    return apiSuccess({ shiftId: shift.id, totalAtmDeposits: shift.totalAtmDeposits.toString(), currentCashInHand: shift.currentCashInHand.toString() }, { request });
  } catch (error) {
    return apiError(error, request);
  }
}
