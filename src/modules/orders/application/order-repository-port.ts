/** Read-side persistence port. Writes are exclusively transaction-scoped. */
export interface OrderRepository<TOrder> {
  list(role: "RETAILER" | "ADMIN", ownerId: string): Promise<TOrder[]>;
}
