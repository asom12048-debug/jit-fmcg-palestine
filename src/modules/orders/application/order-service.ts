import type { z } from "zod";
import { createOrderRequestSchema } from "@/contracts/api";
import { createOrderInRepository, listOrdersInRepository } from "../infrastructure/order-repository";

export type CreateOrderInput = z.infer<typeof createOrderRequestSchema>;

/** Application boundary: the transport layer passes an authorized actor and validated input. */
export async function createOrder(ownerId: string, input: CreateOrderInput) {
  return createOrderInRepository(ownerId, input);
}

export async function listOrders(role: "RETAILER" | "ADMIN", ownerId: string) {
  return listOrdersInRepository(role, ownerId);
}
