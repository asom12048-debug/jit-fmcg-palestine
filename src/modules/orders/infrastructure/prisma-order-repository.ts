import type { OrderRepository } from "../application/order-repository-port";
import type { SafeOrder } from "./order-record";
import { createOrderInRepository, listOrdersInRepository } from "./order-repository";

/** Prisma adapter; only the composition root chooses this implementation. */
export const prismaOrderRepository: OrderRepository<SafeOrder> = {
  create: createOrderInRepository,
  list: listOrdersInRepository,
};
