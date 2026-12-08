import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D, money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ shiftId: z.string(), cashHandedToAccountant: z.coerce.number().nonnegative() });

export async function POST(request: Request) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT"]);
    const input = schema.parse(await request.json());
    const shift = await prisma.$transaction(async (transaction) => {
      const current = await transaction.driverShift.findUnique({ where: { id: input.shiftId } });
      if (!current || current.status !== "OPEN") throw new HttpError(409, "SHIFT_NOT_OPEN");
      const expected = D(current.totalLoadedValue).sub(current.postponedGoodsValue).sub(current.totalAtmDeposits);
      const variance = money(D(input.cashHandedToAccountant).sub(expected));
      if (!variance.eq(0)) throw new HttpError(409, "ZERO_OUT_VARIANCE", { variance: variance.toString(), expected: expected.toString() });
      await transaction.cashTransaction.create({ data: { shiftId: current.id, type: "CASH_TO_ACCOUNTANT", amount: input.cashHandedToAccountant } });
      return transaction.driverShift.update({ where: { id: current.id }, data: { cashHandedToAccountant: input.cashHandedToAccountant, currentCashInHand: 0, varianceAmount: variance, status: "ZEROED_OUT", closedAt: new Date() } });
    });
    return apiSuccess({ shiftId: shift.id, status: shift.status, varianceAmount: shift.varianceAmount.toString(), closedAt: shift.closedAt?.toISOString() }, { request });
  } catch (error) {
    return apiError(error, request);
  }
}
