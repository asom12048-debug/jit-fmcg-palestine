import type { OrderRepository } from "../application/order-repository-port";
import type { SafeOrder } from "./order-record";
import { listOrdersInRepository } from "./order-repository";

/** Read-only repository; order creation always uses the transaction runner. */
export const prismaOrderRepository: OrderRepository<SafeOrder> = { list: listOrdersInRepository };
