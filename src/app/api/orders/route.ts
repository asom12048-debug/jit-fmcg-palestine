import { createOrderRequestSchema } from "@/contracts/api";
import { apiSuccess } from "@/lib/api-response";
import { apiError, requireRole } from "@/lib/authorize";
import { createOrderService } from "@/modules/orders/application/order-service";
import { prismaOrderRepository } from "@/modules/orders/infrastructure/prisma-order-repository";
import { prismaOrderTransactionRunner } from "@/modules/orders/infrastructure/prisma-order-transaction";
import { serializeOrder } from "@/modules/orders/presentation/order-response";

const orders = createOrderService(prismaOrderRepository, prismaOrderTransactionRunner);

export async function POST(request: Request) {
  try {
    const session = await requireRole(["RETAILER"]);
    const input = createOrderRequestSchema.parse(await request.json());
    const result = await orders.createOrder(session.user.id, input);
    return apiSuccess({ order: serializeOrder(result.order), replayed: result.replayed }, { request, status: result.replayed ? 200 : 201 });
  } catch (error) { return apiError(error, request); }
}

export async function GET(request: Request) {
  try {
    const session = await requireRole(["RETAILER", "ADMIN"]);
    const rows = await orders.listOrders(session.user.role as "RETAILER" | "ADMIN", session.user.id);
    return apiSuccess(rows.map(serializeOrder), { request });
  } catch (error) { return apiError(error, request); }
}
