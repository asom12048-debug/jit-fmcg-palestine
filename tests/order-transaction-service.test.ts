import { describe, expect, it, vi } from "vitest";
import { createOrderService } from "@/modules/orders/application/order-service";
import type { OrderRepository } from "@/modules/orders/application/order-repository-port";
import type { OrderTransaction, OrderTransactionRunner } from "@/modules/orders/application/order-transaction-port";

type Order = { id: string };
const input = { idempotencyKey: "key-1", redeemCashback: false, items: [{ productId: "p1", quantity: 2 }] } as Parameters<ReturnType<typeof createOrderService<Order>>["createOrder"]>[1];

function fixture(redeemCashback = false) {
  const transaction: OrderTransaction<Order> = {
    findStoreByOwner: vi.fn(async () => ({ id: "store-1", isActive: true, dailyOrderLimit: 5, orderCooldownMinutes: 0, maxDailySpend: "1000", cashbackBalance: "10" })),
    findOrderByKey: vi.fn(async () => null),
    findOriginalIntent: vi.fn(async () => ({ id: "o1", retailerId: "store-1", redeemCashbackRequested: false, items: [{ productId: "p1", quantity: 2 }] })),
    getActivity: vi.fn(async () => ({ dailyCount: 0, dailyPayable: "0", lastOrderAt: null })),
    findActiveProducts: vi.fn(async () => [{ id: "p1", wholesalePrice: "100", discountPercentage: "10", cashbackPercentage: "5" }] ),
    getUnlockedReward: vi.fn(async () => "10"),
    insertOrder: vi.fn(async () => ({ id: "order-1" })),
    redeemReward: vi.fn(async () => true),
  };
  const runner: OrderTransactionRunner<Order> = { withTransaction: vi.fn(work => work(transaction)) };
  const repository: OrderRepository<Order> = { create: vi.fn(async () => { throw new Error("legacy path must not run"); }), list: vi.fn(async () => []) };
  return { transaction, runner, repository, service: createOrderService(repository, runner), command: { ...input, redeemCashback } };
}

describe("orders transaction-scoped application orchestration", () => {
  it("creates an order with the scoped transaction and preserves pricing", async () => {
    const { service, command, transaction, repository, runner } = fixture();
    await expect(service.createOrder("owner-1", command)).resolves.toEqual({ order: { id: "order-1" }, replayed: false });
    expect(runner.withTransaction).toHaveBeenCalledTimes(1);
    expect(transaction.insertOrder).toHaveBeenCalledWith(expect.objectContaining({ subtotalAmount: "180", totalDiscountSaved: "20", finalPayableCod: "180", retailerId: "store-1" }));
    expect(repository.create).not.toHaveBeenCalled();
    expect(transaction.redeemReward).not.toHaveBeenCalled();
  });
  it("replays a matching order without inserting or debiting", async () => {
    const { service, transaction, command } = fixture();
    vi.mocked(transaction.findOrderByKey).mockResolvedValue({ id: "o1" });
    await expect(service.createOrder("owner-1", command)).resolves.toEqual({ order: { id: "o1" }, replayed: true });
    expect(transaction.insertOrder).not.toHaveBeenCalled();
    expect(transaction.redeemReward).not.toHaveBeenCalled();
  });
  it("rejects a conflicting replay before financial changes", async () => {
    const { service, transaction, command } = fixture(true);
    vi.mocked(transaction.findOrderByKey).mockResolvedValue({ id: "o1" });
    await expect(service.createOrder("owner-1", command)).rejects.toThrow("IDEMPOTENCY_KEY_CONFLICT");
    expect(transaction.insertOrder).not.toHaveBeenCalled();
  });
  it("propagates reward debit failure to reject the unit of work", async () => {
    const { service, transaction, command } = fixture(true);
    vi.mocked(transaction.redeemReward).mockResolvedValue(false);
    await expect(service.createOrder("owner-1", command)).rejects.toThrow();
    expect(transaction.redeemReward).toHaveBeenCalledWith("store-1", "order-1", "10");
  });
});
