import { describe, expect, it } from "vitest";
import { createCartSnapshot, restoreCartSnapshot } from "@/lib/cart-history";

describe("التراجع عن تفريغ السلة", () => {
  it("يستعيد جميع الأصناف والكميات وخيار استخدام الكاش باك", () => {
    const originalCart = { "product-a": 2, "product-b": 5 };
    const snapshot = createCartSnapshot(originalCart, true);

    expect(snapshot).toEqual({
      cart: { "product-a": 2, "product-b": 5 },
      redeemCashback: true,
    });

    const restored = restoreCartSnapshot(snapshot);
    expect(restored).toEqual({
      cart: originalCart,
      redeemCashback: true,
    });
  });

  it("يحفظ نسخة مستقلة حتى لا تفسدها تعديلات السلة اللاحقة", () => {
    const originalCart = { "product-a": 2 };
    const snapshot = createCartSnapshot(originalCart, false);
    originalCart["product-a"] = 9;

    expect(restoreCartSnapshot(snapshot)).toEqual({
      cart: { "product-a": 2 },
      redeemCashback: false,
    });
  });

  it("لا ينشئ نقطة تراجع عند محاولة تفريغ سلة فارغة", () => {
    expect(createCartSnapshot({}, true)).toBeNull();
    expect(restoreCartSnapshot(null)).toBeNull();
  });
});
