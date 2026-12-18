import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const legacy = readFileSync("src/modules/orders/infrastructure/order-repository.ts", "utf8");
const service = readFileSync("src/modules/orders/application/order-service.ts", "utf8");

describe("single order creation orchestration", () => {
  it("delegates compatibility creation to the transaction-scoped application use case", () => {
    expect(legacy).toContain("createOrderService(prismaOrderRepository, prismaOrderTransactionRunner).createOrder(ownerId, input)");
    expect(legacy).not.toContain("prisma.$transaction");
    expect(legacy).not.toContain("transaction.order.create");
    expect(legacy).not.toContain("cashbackLedger.create");
    expect(service).toContain("runner.withTransaction");
  });
  it("keeps a single financial decision owner", () => {
    expect(legacy).not.toContain("priceOrder(");
    expect(legacy).not.toContain("assertOrderEligibility(");
    expect(service).toContain("priceOrder(");
    expect(service).toContain("assertOrderEligibility(");
  });
});
