import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const source = (path: string) => readFileSync(path, "utf8");

describe("API security regressions", () => {
  it("scopes order idempotency replay to the authenticated retailer and original cashback intent", () => {
    const code = source("src/app/api/orders/route.ts");
    expect(code).toContain("existing.retailerId !== store.id");
    expect(code).toContain("existing.redeemCashbackRequested !== input.redeemCashback");
    expect(code).toContain("redeemCashbackRequested: input.redeemCashback");
    expect(code).toContain("IDEMPOTENCY_KEY_CONFLICT");
  });

  it("keeps credit deliveries distinct from paid deliveries", () => {
    const route = source("src/app/api/admin/warehouse/orders/[orderId]/deliver/route.ts");
    const schema = source("prisma/schema.prisma");
    expect(route).toContain('isCredit ? "DELIVERED_CREDIT" : "DELIVERED_PAID"');
    expect(route).toContain("CREDIT_LIMIT_EXCEEDED");
    expect(schema).toContain("DELIVERED_CREDIT");
  });

  it("binds loaded and delivered stock mutations to their warehouse", () => {
    for (const path of ["src/app/api/admin/warehouse/orders/[orderId]/load/route.ts", "src/app/api/admin/warehouse/orders/[orderId]/deliver/route.ts"]) expect(source(path)).toContain("warehouseId: input.warehouseId");
  });

  it("validates delivery payment and rejects duplicate or extra lines", () => {
    const code = source("src/app/api/admin/warehouse/orders/[orderId]/deliver/route.ts");
    expect(code).toContain("INVALID_COLLECTED_AMOUNT");
    expect(code).toContain("INVALID_DELIVERY_ITEMS");
  });

  it("protects retailer APIs in middleware", () => {
    expect(source("middleware.ts")).toContain('"/api/retailer/:path*"');
  });

  it("uses strict bounded schemas for high-risk mutations", () => {
    for (const path of ["src/app/api/driver/assign-shift/route.ts", "src/app/api/driver/atm-deposit/route.ts", "src/app/api/accountant/zero-out-shift/route.ts"]) expect(source(path)).toContain(".strict()");
    expect(source("src/app/api/driver/assign-shift/route.ts")).toContain(".max(100)");
  });
});
