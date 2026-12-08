import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { securityAudit } from "@/lib/security-audit";
import { z } from "zod";

const receiptUrl = z.string().url().max(2048).refine((value) => new URL(value).protocol === "https:", "HTTPS_REQUIRED").refine((value) => {
  const allowed = process.env.RECEIPT_IMAGE_HOSTS?.split(",").map((host) => host.trim()).filter(Boolean);
  return !allowed?.length || allowed.includes(new URL(value).hostname);
}, "UNTRUSTED_RECEIPT_HOST");
const schema = z.object({ shiftId: z.string().min(1).max(128), amount: z.coerce.number().positive(), receiptImageUrl: receiptUrl, idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const replay = await transaction.cashTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (replay) {
        if (replay.shiftId !== input.shiftId || replay.type !== "ATM_DEPOSIT" || !D(replay.amount).eq(input.amount) || replay.receiptImageUrl !== input.receiptImageUrl) throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
        const shift = await transaction.driverShift.findFirst({ where: { id: input.shiftId, driverId: session.user.id } });
        if (!shift) throw new HttpError(404, "SHIFT_NOT_FOUND");
        return { shift, replayed: true as const };
      }
      const current = await transaction.driverShift.findUnique({ where: { id: input.shiftId } });
      if (!current || current.driverId !== session.user.id || current.status !== "OPEN") throw new HttpError(409, "SHIFT_NOT_OPEN");
      if (D(input.amount).gt(current.currentCashInHand)) throw new HttpError(400, "DEPOSIT_EXCEEDS_CASH");
      const updated = await transaction.driverShift.updateMany({ where: { id: current.id, status: "OPEN", currentCashInHand: { gte: input.amount } }, data: { totalAtmDeposits: { increment: input.amount }, currentCashInHand: { decrement: input.amount } } });
      if (updated.count !== 1) throw new HttpError(409, "CASH_BALANCE_CHANGED");
      await transaction.cashTransaction.create({ data: { shiftId: current.id, type: "ATM_DEPOSIT", amount: input.amount, receiptImageUrl: input.receiptImageUrl, idempotencyKey: input.idempotencyKey } });
      return { shift: await transaction.driverShift.findUniqueOrThrow({ where: { id: current.id } }), replayed: false as const };
    }, { isolationLevel: "Serializable" });
    securityAudit(request, { action: "ATM_DEPOSIT", result: result.replayed ? "REPLAY" : "SUCCESS", actorId: session.user.id, actorRole: session.user.role, resourceType: "DriverShift", resourceId: result.shift.id, metadata: { amount: input.amount } });
    return apiSuccess({ shiftId: result.shift.id, totalAtmDeposits: result.shift.totalAtmDeposits.toString(), currentCashInHand: result.shift.currentCashInHand.toString(), replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
