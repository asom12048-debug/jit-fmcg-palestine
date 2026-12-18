import { describe, expect, it } from "vitest";
import { D, money, netPrice, pct } from "@/lib/money";
import { priceOrder } from "@/modules/orders/domain/order-pricing";

describe("orders financial precision regression", () => {
  it("preserves half-up rounding at positive and negative ties", () => {
    expect(money("10.005").toFixed(2)).toBe("10.01");
    expect(money("-10.005").toFixed(2)).toBe("-10.01");
    expect(money("0.004").toFixed(2)).toBe("0.00");
  });

  it("uses decimal arithmetic for fractional discounts and cashback", () => {
    expect(netPrice("0.30", "10").toFixed(2)).toBe("0.27");
    expect(pct("0.27", "2.5").toDecimalPlaces(4).toFixed(4)).toBe("0.0068");
  });

  it("preserves per-unit rounding and four-place cashback accumulation", () => {
    const result = priceOrder(
      [{ productId: "p1", quantity: 3 }],
      [{ id: "p1", wholesalePrice: "10.005", discountPercentage: "0", cashbackPercentage: "2.5" }],
    );
    expect(result.subtotal.toFixed(2)).toBe("30.03");
    expect(result.saved.toFixed(2)).toBe("0.00");
    expect(result.earned.toFixed(4)).toBe("0.7509");
    expect(result.lines[0].unitNetPrice.toFixed(2)).toBe("10.01");
    expect(D(result.lines[0].earnedCashbackAmount).toFixed(4)).toBe("0.7509");
  });
});
