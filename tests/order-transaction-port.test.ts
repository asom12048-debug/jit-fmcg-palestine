import { describe, expect, it, vi } from "vitest";
import type { OrderTransaction, OrderTransactionRunner } from "@/modules/orders/application/order-transaction-port";

type Order = { id: string };

function fakeRunner(): { runner: OrderTransactionRunner<Order>; transaction: OrderTransaction<Order> } {
  const transaction: OrderTransaction<Order> = {
    findStoreByOwner: vi.fn(async () => null), findOrderByKey: vi.fn(async () => null),
    findOriginalIntent: vi.fn(async () => ({ id: "o1", retailerId: "s1", redeemCashbackRequested: false, items: [] })),
    getActivity: vi.fn(async () => ({ dailyCount: 0, dailyPayable: "0", lastOrderAt: null })),
    findActiveProducts: vi.fn(async () => []), getUnlockedReward: vi.fn(async () => "0"),
    insertOrder: vi.fn(async () => ({ id: "o1" })), redeemReward: vi.fn(async () => true),
  };
  return { transaction, runner: { withTransaction: work => work(transaction) } };
}

describe("transaction-scoped orders port", () => {
  it("provides one scoped repository to all operations in a unit of work", async () => {
    const { runner, transaction } = fakeRunner();
    const result = await runner.withTransaction(async tx => {
      expect(tx).toBe(transaction);
      await tx.findStoreByOwner("owner-1");
      await tx.getUnlockedReward("store-1");
      return "done";
    });
    expect(result).toBe("done");
    expect(transaction.findStoreByOwner).toHaveBeenCalledWith("owner-1");
    expect(transaction.getUnlockedReward).toHaveBeenCalledWith("store-1");
  });
  it("propagates a failed unit of work to the transaction runner", async () => {
    const { runner } = fakeRunner();
    await expect(runner.withTransaction(async () => { throw new Error("abort transaction"); })).rejects.toThrow("abort transaction");
  });
});
