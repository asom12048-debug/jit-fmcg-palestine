import { describe, expect, it, vi } from "vitest";
import { createOrderService } from "@/modules/orders/application/order-service";
import type { OrderRepository } from "@/modules/orders/application/order-repository-port";
import type { OrderTransactionRunner, OrderTransaction } from "@/modules/orders/application/order-transaction-port";
import { orderPricingArithmetic } from "@/modules/orders/infrastructure/order-pricing-adapter";

type Order = { id: string; retailerId: string };
function setup() {
  const list = vi.fn<OrderRepository<Order>["list"]>(async (_role, ownerId) => [{ id: "order-1", retailerId: ownerId }]);
  const repository: OrderRepository<Order> = { list };
  const runner: OrderTransactionRunner<Order> = { withTransaction: vi.fn(async work => work({ findStoreByOwner: async () => null } as OrderTransaction<Order>)) };
  return { service: createOrderService(repository, runner, orderPricingArithmetic), list, runner };
}
describe("orders application/repository port integration", () => {
  it("requires the transaction runner for creation", async () => {
    const { service, runner } = setup();
    const input = { idempotencyKey: "key-1", redeemCashback: false, items: [{ productId: "p1", quantity: 2 }] } as Parameters<typeof service.createOrder>[1];
    await expect(service.createOrder("owner-1", input)).rejects.toThrow("RETAILER_STORE_INACTIVE");
    expect(runner.withTransaction).toHaveBeenCalledTimes(1);
  });
  it("forwards retailer scope to the repository", async () => {
    const { service, list } = setup();
    await expect(service.listOrders("RETAILER", "owner-1")).resolves.toEqual([{ id: "order-1", retailerId: "owner-1" }]);
    expect(list).toHaveBeenCalledExactlyOnceWith("RETAILER", "owner-1");
  });
  it("forwards admin scope", async () => {
    const { service, list } = setup();
    await service.listOrders("ADMIN", "admin-1");
    expect(list).toHaveBeenCalledExactlyOnceWith("ADMIN", "admin-1");
  });
});
