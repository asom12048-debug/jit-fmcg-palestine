import { describe, expect, it } from "vitest";
import { priceOrder } from "@/modules/orders/domain/order-pricing";
import { orderPricingArithmetic } from "@/modules/orders/infrastructure/order-pricing-adapter";
const product = { id: "p1", wholesalePrice: "100", discountPercentage: "10", cashbackPercentage: "5" };
describe("orders domain pricing", () => {
  it("calculates net prices, savings and cashback with existing rounding", () => {
    const result = priceOrder([{ productId: "p1", quantity: 2 }], [product], orderPricingArithmetic);
    expect(result.subtotal.toFixed(2)).toBe("180.00");
    expect(result.saved.toFixed(2)).toBe("20.00");
    expect(result.earned.toFixed(4)).toBe("9.0000");
    expect(result.lines[0].unitNetPrice.toFixed(2)).toBe("90.00");
    expect(result.lines[0].earnedCashbackAmount.toFixed(4)).toBe("9.0000");
  });
  it("rounds net unit price before multiplying quantity", () => {
    const result = priceOrder([{ productId: "p1", quantity: 3 }], [{ ...product, wholesalePrice: "0.05", discountPercentage: "10", cashbackPercentage: "0" }], orderPricingArithmetic);
    expect(result.lines[0].unitNetPrice.toFixed(2)).toBe("0.05");
    expect(result.subtotal.toFixed(2)).toBe("0.15");
  });
  it("does not mutate input arrays", () => {
    const items = Object.freeze([{ productId: "p1", quantity: 1 }]);
    const products = Object.freeze([Object.freeze(product)]);
    expect(priceOrder(items, products, orderPricingArithmetic).subtotal.toFixed(2)).toBe("90.00");
  });
  it("fails explicitly when a requested product is absent", () => {
    expect(() => priceOrder([{ productId: "missing", quantity: 1 }], [product], orderPricingArithmetic)).toThrow("Missing priced product");
  });
});
