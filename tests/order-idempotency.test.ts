import { describe, expect, it } from "vitest";
import { sameOrderIntent, type OrderIntent } from "@/modules/orders/domain/order-idempotency";

const original: OrderIntent = { retailerId: "store-1", redeemCashback: false, items: [{ productId: "a", quantity: 2 }, { productId: "b", quantity: 1 }] };

describe("order idempotency domain policy", () => {
  it("accepts an identical intent regardless of line order", () => {
    expect(sameOrderIntent(original, { ...original, items: [...original.items].reverse() })).toBe(true);
  });
  it("accepts reordered duplicate product lines with different quantities", () => {
    const intent: OrderIntent = { ...original, items: [{ productId: "a", quantity: 2 }, { productId: "a", quantity: 5 }, { productId: "b", quantity: 1 }] };
    expect(sameOrderIntent(intent, { ...intent, items: [intent.items[1], intent.items[2], intent.items[0]] })).toBe(true);
  });
  it("rejects changed quantities even with duplicate product lines", () => {
    const intent: OrderIntent = { ...original, items: [{ productId: "a", quantity: 2 }, { productId: "a", quantity: 5 }] };
    expect(sameOrderIntent(intent, { ...intent, items: [{ productId: "a", quantity: 2 }, { productId: "a", quantity: 6 }] })).toBe(false);
  });
  it("rejects replay by another retailer", () => {
    expect(sameOrderIntent(original, { ...original, retailerId: "store-2" })).toBe(false);
  });
  it("rejects a changed cashback redemption request", () => {
    expect(sameOrderIntent(original, { ...original, redeemCashback: true })).toBe(false);
  });
  it("rejects changed quantities, products, and line counts", () => {
    expect(sameOrderIntent(original, { ...original, items: [{ productId: "a", quantity: 3 }, original.items[1]] })).toBe(false);
    expect(sameOrderIntent(original, { ...original, items: [{ productId: "c", quantity: 2 }, original.items[1]] })).toBe(false);
    expect(sameOrderIntent(original, { ...original, items: [original.items[0]] })).toBe(false);
  });
  it("does not mutate frozen input", () => {
    const items = Object.freeze([...original.items]);
    expect(sameOrderIntent({ ...original, items }, original)).toBe(true);
  });
});
