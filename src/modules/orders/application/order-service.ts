import type { z } from "zod";
import { createOrderRequestSchema } from "@/contracts/api";
import type { OrderRepository } from "./order-repository-port";

export type CreateOrderInput = z.infer<typeof createOrderRequestSchema>;

/** The application depends only on its port, never on Prisma or an infrastructure implementation. */
export function createOrderService<TOrder>(repository: OrderRepository<TOrder>) {
  return {
    createOrder(ownerId: string, input: CreateOrderInput) {
      return repository.create(ownerId, input);
    },
    listOrders(role: "RETAILER" | "ADMIN", ownerId: string) {
      return repository.list(role, ownerId);
    },
  };
}
