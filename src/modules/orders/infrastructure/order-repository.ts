import { prisma } from "@/lib/prisma";
import type { CreateOrderInput } from "../application/order-service";
import { createOrderService } from "../application/order-service";
import { orderPricingArithmetic } from "./order-pricing-adapter";
import { orderSelect } from "./order-record";
import { prismaOrderTransactionRunner } from "./prisma-order-transaction";

/** Compatibility entry point delegates to the single transaction-scoped use case. */
export function createOrderInRepository(ownerId: string, input: CreateOrderInput) {
  return createOrderService({ list: listOrdersInRepository }, prismaOrderTransactionRunner, orderPricingArithmetic).createOrder(ownerId, input);
}

export async function listOrdersInRepository(role: "RETAILER" | "ADMIN", ownerId: string) {
  const where = role === "RETAILER" ? { retailer: { ownerId } } : {};
  return prisma.order.findMany({ where, select: orderSelect, orderBy: { createdAt: "desc" }, take: 50 });
}
