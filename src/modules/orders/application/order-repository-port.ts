import type { CreateOrderInput } from "./order-service";

/** Persistence-agnostic contract owned by the application layer. */
export interface OrderRepository<TOrder> {
  create(ownerId: string, input: CreateOrderInput): Promise<{ order: TOrder; replayed: boolean }>;
  list(role: "RETAILER" | "ADMIN", ownerId: string): Promise<TOrder[]>;
}
