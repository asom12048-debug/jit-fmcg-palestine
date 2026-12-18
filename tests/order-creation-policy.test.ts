import { describe, expect, it } from "vitest";
import { assertOrderEligibility, assertReplayIntent, OrderCreationPolicyError } from "@/modules/orders/application/order-creation-policy";

const now = new Date("2026-01-01T12:00:00Z");
const base = { dailyCount: 0, dailyLimit: 5, lastOrderAt: null, cooldownMinutes: 10, now, items: [{ productId: "a" }, { productId: "b" }] };
const intent = { retailerId: "shop-1", redeemCashback: false, items: [{ productId: "a", quantity: 2 }] };

describe("orders application policy coordination", () => {
  it("accepts unchanged replay intent", () => {
    expect(() => assertReplayIntent(intent, { ...intent, items: [...intent.items] })).not.toThrow();
  });
  it("rejects replay by a different retailer with a typed error", () => {
    expect(() => assertReplayIntent(intent, { ...intent, retailerId: "shop-2" })).toThrowError(OrderCreationPolicyError);
    expect(() => assertReplayIntent(intent, { ...intent, retailerId: "shop-2" })).toThrow("IDEMPOTENCY_KEY_CONFLICT");
  });
  it("rejects changed cashback intent", () => {
    expect(() => assertReplayIntent(intent, { ...intent, redeemCashback: true })).toThrow("IDEMPOTENCY_KEY_CONFLICT");
  });
  it("enforces daily limit before duplicate-product validation", () => {
    expect(() => assertOrderEligibility({ ...base, dailyCount: 5, items: [{ productId: "a" }, { productId: "a" }] })).toThrow("DAILY_ORDER_LIMIT_REACHED");
  });
  it("rejects cooldown before duplicate-product validation", () => {
    expect(() => assertOrderEligibility({ ...base, lastOrderAt: now, items: [{ productId: "a" }, { productId: "a" }] })).toThrow("ORDER_COOLDOWN_ACTIVE");
  });
  it("rejects duplicate products and accepts distinct products", () => {
    expect(() => assertOrderEligibility({ ...base, items: [{ productId: "a" }, { productId: "a" }] })).toThrow("DUPLICATE_PRODUCT");
    expect(() => assertOrderEligibility(base)).not.toThrow();
  });
});
