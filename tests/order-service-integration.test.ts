import { describe, expect, it, vi } from "vitest";
import { createOrderService } from "@/modules/orders/application/order-service";
import type { OrderRepository } from "@/modules/orders/application/order-repository-port";

type Order = { id: string; retailerId: string };

function setup() {
  const create = vi.fn<OrderRepository<Order>["create"]>(async ownerId => ({ order: { id: "order-1", retailerId: ownerId }, replayed: false }));
  const list = vi.fn<OrderRepository<Order>["list"]>(async (_role, ownerId) => [{ id: "order-1", retailerId: ownerId }]);
  const repository: OrderRepository<Order> = { create, list };
  return { service: createOrderService(repository), create, list };
}

describe("orders application/repository port integration", () => {
  it("passes the authenticated actor and validated order input to the injected repository", async () => {
    const { service, create } = setup();
    const input = { idempotencyKey: "key-1", redeemCashback: false, items: [{ productId: "p1", quantity: 2 }] } as Parameters<typeof service.createOrder>[1];
    const result = await service.createOrder("retailer-owner", input);
    expect(create).toHaveBeenCalledExactlyOnceWith("retailer-owner", input);
    expect(result).toEqual({ order: { id: "order-1", retailerId: "retailer-owner" }, replayed: false });
  });

  it("forwards retailer scope to the repository", async () => {
    const { service, list } = setup();
    await expect(service.listOrders("RETAILER", "owner-1")).resolves.toEqual([{ id: "order-1", retailerId: "owner-1" }]);
    expect(list).toHaveBeenCalledExactlyOnceWith("RETAILER", "owner-1");
  });

  it("forwards admin scope without changing authorization semantics", async () => {
    const { service, list } = setup();
    await service.listOrders("ADMIN", "admin-1");
    expect(list).toHaveBeenCalledExactlyOnceWith("ADMIN", "admin-1");
  });

  it("propagates repository errors without swallowing failures", async () => {
    const repository: OrderRepository<Order> = {
      create: vi.fn(async () => { throw new Error("database unavailable"); }),
      list: vi.fn(async () => []),
    };
    const service = createOrderService(repository);
    await expect(service.createOrder("owner", {} as Parameters<typeof service.createOrder>[1])).rejects.toThrow("database unavailable");
  });
});
