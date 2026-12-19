import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const legacy = readFileSync("src/modules/orders/infrastructure/order-repository.ts", "utf8");
const service = readFileSync("src/modules/orders/application/order-service.ts", "utf8");
describe("single order creation orchestration", () => {
  it("delegates compatibility creation without dynamic imports or cycles", () => {
    expect(legacy).toContain("createOrderService({ list: listOrdersInRepository }, prismaOrderTransactionRunner, orderPricingArithmetic).createOrder(ownerId, input)");
    expect(legacy).not.toContain("await import(");
    expect(legacy).not.toContain("prisma.$transaction");
    expect(legacy).not.toContain("transaction.order.create");
    expect(legacy).not.toContain("cashbackLedger.create");
    expect(service).toContain("runner.withTransaction");
  });
  it("keeps financial decisions in the use case", () => {
    expect(legacy).not.toContain("priceOrder(");
    expect(legacy).not.toContain("assertOrderEligibility(");
    expect(service).toContain("priceOrder(");
    expect(service).toContain("assertOrderEligibility(");
  });
});
