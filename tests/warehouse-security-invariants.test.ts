import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const migration = readFileSync("prisma/migrations/20261213113000_warehouse_security_invariants/migration.sql", "utf8");

describe("warehouse database security invariants", () => {
  it("prevents negative inventory and invalid movement arithmetic", () => {
    expect(migration).toContain('"StockBalance_quantity_nonnegative"');
    expect(migration).toContain('CHECK ("quantity" >= 0)');
    expect(migration).toContain('"StockMovement_balance_arithmetic"');
    expect(migration).toContain('"balanceAfter" = "balanceBefore" + "quantity"');
  });

  it("constrains purchase and receipt quantities and costs", () => {
    for (const constraint of [
      "PurchaseOrderItem_orderedQuantity_positive",
      "PurchaseOrderItem_receivedQuantity_bounded",
      "PurchaseOrderItem_unitCost_nonnegative",
      "GoodsReceiptItem_nonempty",
      "GoodsReceiptItem_unitCost_nonnegative",
      "GoodsReceiptItem_rejection_reason",
    ]) expect(migration).toContain(`"${constraint}"`);
  });

  it("enforces nonnegative cycle counts and arithmetic variance", () => {
    expect(migration).toContain('"CycleCountLine_systemQuantity_nonnegative"');
    expect(migration).toContain('"CycleCountLine_countedQuantity_nonnegative"');
    expect(migration).toContain('"CycleCountLine_variance_arithmetic"');
  });

  it("uses NOT VALID so deployment does not silently rewrite or trust historical rows", () => {
    expect(migration.match(/NOT VALID/g)?.length).toBeGreaterThanOrEqual(10);
  });
});
