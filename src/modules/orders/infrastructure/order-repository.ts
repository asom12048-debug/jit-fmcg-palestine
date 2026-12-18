import { prisma } from "@/lib/prisma";
import type { CreateOrderInput } from "../application/order-service";
import { orderSelect } from "./order-record";
import { prismaOrderTransactionRunner } from "./prisma-order-transaction";

/** Compatibility entry point: never duplicate business decisions or database writes here. */
export async function createOrderInRepository(ownerId: string, input: CreateOrderInput) {
  // Dynamic import avoids a module-initialization cycle with the repository adapter.
  const { createOrderService } = await import("../application/order-service");
  const { prismaOrderRepository } = await import("./prisma-order-repository");
  return createOrderService(prismaOrderRepository, prismaOrderTransactionRunner).createOrder(ownerId, input);
}

export async function listOrdersInRepository(role: "RETAILER" | "ADMIN", ownerId: string) {
  const where = role === "RETAILER" ? { retailer: { ownerId } } : {};
  return prisma.order.findMany({ where, select: orderSelect, orderBy: { createdAt: "desc" }, take: 50 });
}
