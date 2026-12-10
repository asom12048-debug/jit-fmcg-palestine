import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { driverDeliveryProof } from "@/lib/driver-delivery-proof";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    await requireRole(["ADMIN"]);
    const { orderId } = await context.params;
    if (!orderId || orderId.length > 128) throw new HttpError(404, "DELIVERY_PROOF_NOT_FOUND");
    const stop = await prisma.deliveryStop.findUnique({ where: { orderId }, select: { status: true, recipientName: true, signatureData: true } });
    const proof = driverDeliveryProof.safeParse({ recipientName: stop?.recipientName, signatureData: stop?.signatureData });
    if (stop?.status !== "DELIVERED" || !proof.success) throw new HttpError(404, "DELIVERY_PROOF_NOT_FOUND");
    const bytes = Buffer.from(proof.data.signatureData.slice("data:image/png;base64,".length), "base64");
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "image/png", "content-disposition": "attachment; filename=delivery-signature.png", "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
  } catch (error) { return apiError(error, request); }
}
