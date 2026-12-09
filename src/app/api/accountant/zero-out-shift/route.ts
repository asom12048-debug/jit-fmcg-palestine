import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D, money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { securityAudit } from "@/lib/security-audit";
import { z } from "zod";

const schema = z.object({ shiftId: z.string().min(1).max(128), cashHandedToAccountant: z.coerce.number().nonnegative(), idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request) {
  try {
    const session = await requireRole(["ACCOUNTANT", "ADMIN"]);
    const input = schema.parse(await request.json());
    const result = await prisma.$transaction(async (transaction) => {
      const replay = await transaction.cashTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (replay) {
        if (replay.shiftId !== input.shiftId || replay.type !== "CASH_TO_ACCOUNTANT" || !D(replay.amount).eq(input.cashHandedToAccountant)) throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
        return { shift: await transaction.driverShift.findUniqueOrThrow({ where: { id: input.shiftId } }), replayed: true as const };
      }
      const current = await transaction.driverShift.findUnique({ where: { id: input.shiftId } });
      if (!current || current.status !== "OPEN") throw new HttpError(409, "SHIFT_NOT_OPEN");
      const expected = D(current.currentCashInHand);
      const variance = money(D(input.cashHandedToAccountant).sub(expected));
      if (!variance.eq(0)) throw new HttpError(409, "ZERO_OUT_VARIANCE", { variance: variance.toString(), expected: expected.toString() });
      const closed = await transaction.driverShift.updateMany({ where: { id: current.id, status: "OPEN", currentCashInHand: current.currentCashInHand }, data: { cashHandedToAccountant: input.cashHandedToAccountant, currentCashInHand: 0, varianceAmount: variance, status: "ZEROED_OUT", closedAt: new Date() } });
      if (closed.count !== 1) throw new HttpError(409, "SHIFT_BALANCE_CHANGED");
      const movement = await transaction.cashTransaction.create({ data: { shiftId: current.id, type: "CASH_TO_ACCOUNTANT", amount: input.cashHandedToAccountant, idempotencyKey: input.idempotencyKey } });
      await transaction.$executeRaw`
        INSERT INTO "AccountingAudit" ("action", "movementId", "resourceId", "actorId", "actorRole", "amount", "beforeAmount", "afterAmount")
        VALUES ('SHIFT_SETTLED', ${movement.id}, ${current.id}, ${session.user.id}, ${session.user.role}, ${movement.amount.toFixed(2)}::numeric, ${expected.toFixed(2)}::numeric, 0.00)`;
      return { shift: await transaction.driverShift.findUniqueOrThrow({ where: { id: current.id } }), replayed: false as const };
    }, { isolationLevel: "Serializable" });
    securityAudit(request, { action: "SHIFT_ZERO_OUT", result: result.replayed ? "REPLAY" : "SUCCESS", actorId: session.user.id, actorRole: session.user.role, resourceType: "DriverShift", resourceId: result.shift.id, metadata: { amount: input.cashHandedToAccountant } });
    return apiSuccess({ shiftId: result.shift.id, status: result.shift.status, varianceAmount: result.shift.varianceAmount.toString(), closedAt: result.shift.closedAt?.toISOString(), replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
