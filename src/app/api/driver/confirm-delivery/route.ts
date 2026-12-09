import { apiSuccess } from "@/lib/api-response";
import { apiError, requireRole } from "@/lib/authorize";
import { confirmOrderDelivery } from "@/lib/confirm-order-delivery";
import { securityAudit } from "@/lib/security-audit";
import { z } from "zod";

const schema = z.object({ orderId: z.string().min(1).max(128), cashCollected: z.coerce.number().nonnegative(), idempotencyKey: z.string().uuid() }).strict();

export async function POST(request: Request) {
  try {
    const session = await requireRole(["DRIVER"]);
    const input = schema.parse(await request.json());
    const result = await confirmOrderDelivery({ ...input, actorId: session.user.id, driverOnly: true, paymentMethod: "CASH", amount: input.cashCollected });
    securityAudit(request, { action: "DELIVERY_COLLECTION", result: result.replayed ? "REPLAY" : "SUCCESS", actorId: session.user.id, actorRole: session.user.role, resourceType: "Order", resourceId: result.orderId, metadata: { amount: input.cashCollected } });
    return apiSuccess({ orderId: result.orderId, status: result.status, replayed: result.replayed }, { request });
  } catch (error) { return apiError(error, request); }
}
