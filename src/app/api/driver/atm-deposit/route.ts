import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const receiptUrl = z.string().url().max(2048).refine((value) => new URL(value).protocol === "https:", "HTTPS_REQUIRED").refine((value) => {
  const allowed = process.env.RECEIPT_IMAGE_HOSTS?.split(",").map((host) => host.trim()).filter(Boolean);
  return !allowed?.length || allowed.includes(new URL(value).hostname);
}, "UNTRUSTED_RECEIPT_HOST");
const schema = z.object({ shiftId: z.string().min(1).max(128), amount: z.coerce.number().positive(), receiptImageUrl: receiptUrl }).strict();

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const shift = await prisma.$transaction(async (transaction) => {
      const current = await transaction.driverShift.findUnique({ where: { id: input.shiftId } });
      if (!current || current.driverId !== session.user.id || current.status !== "OPEN") throw new HttpError(409, "SHIFT_NOT_OPEN");
      if (D(input.amount).gt(current.currentCashInHand)) throw new HttpError(400, "DEPOSIT_EXCEEDS_CASH");
      await transaction.cashTransaction.create({ data: { shiftId: current.id, type: "ATM_DEPOSIT", amount: input.amount, receiptImageUrl: input.receiptImageUrl } });
      const updated = await transaction.driverShift.updateMany({ where: { id: current.id, status: "OPEN", currentCashInHand: { gte: input.amount } }, data: { totalAtmDeposits: { increment: input.amount }, currentCashInHand: { decrement: input.amount } } });
      if (updated.count !== 1) throw new HttpError(409, "CASH_BALANCE_CHANGED");
      return transaction.driverShift.findUniqueOrThrow({ where: { id: current.id } });
    }, { isolationLevel: "Serializable" });
    return apiSuccess({ shiftId: shift.id, totalAtmDeposits: shift.totalAtmDeposits.toString(), currentCashInHand: shift.currentCashInHand.toString() }, { request });
  } catch (error) { return apiError(error, request); }
}
