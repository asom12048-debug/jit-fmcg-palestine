import { apiSuccess } from "@/lib/api-response";
import { apiError, requireRole } from "@/lib/authorize";
import { confirmOrderDelivery } from "@/lib/confirm-order-delivery";
import { z } from "zod";

const id = z.string().min(1).max(128);
const image = z.string().max(1_600_000).regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/);
const line = z.object({ orderItemId: id, deliveredQuantity: z.number().int().min(0), returnedQuantity: z.number().int().min(0), damagedQuantity: z.number().int().min(0) }).strict();
const schema = z.object({ warehouseId: id, recipientName: z.string().trim().min(2).max(100), paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "CREDIT"]), amountCollected: z.number().nonnegative(), signatureData: image, proofImageData: image, idempotencyKey: z.string().uuid(), items: z.array(line).min(1).max(100) }).strict();

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const session = await requireRole(["ADMIN"]);
    const { orderId } = await context.params;
    const input = schema.parse(await request.json());
    const { paymentMethod, amountCollected, idempotencyKey, ...proof } = input;
    const result = await confirmOrderDelivery({ orderId, actorId: session.user.id, driverOnly: false, paymentMethod, amount: amountCollected, idempotencyKey, proof });
    return apiSuccess({ ...result, status: "DELIVERED" }, { request });
  } catch (error) { return apiError(error, request); }
}
