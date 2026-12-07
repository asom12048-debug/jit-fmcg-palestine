import { describe, expect, it } from "vitest";
import {
  buildCartLines,
  buildOrderItems,
  buildRecommendedCart,
  calculateCartTotals,
  cartUnitCount,
  isCartOverLimit,
  parseCart,
  serializeCart,
  setCartQuantity,
} from "@/lib/cart";

const products = [
  { id: "milk", wholesalePrice: "10", netPrice: "8", cashbackPercentage: "5" },
  { id: "rice", wholesalePrice: "20", netPrice: "18", cashbackPercentage: "2" },
];

describe("عمليات السلة", () => {
  it("يضيف منتجًا ويحدّث كميته دون تغيير السلة الأصلية", () => {
    const original = { milk: 1 };
    const updated = setCartQuantity(original, "rice", 3);
    expect(updated).toEqual({ milk: 1, rice: 3 });
    expect(original).toEqual({ milk: 1 });
  });

  it("يحذف المنتج عندما تصبح كميته صفرًا أو أقل", () => {
    expect(setCartQuantity({ milk: 2, rice: 1 }, "milk", 0)).toEqual({ rice: 1 });
    expect(setCartQuantity({ milk: 2 }, "milk", -1)).toEqual({});
  });

  it("يحد الكمية القصوى ويحوّل الكميات الكسرية إلى عدد صحيح", () => {
    expect(setCartQuantity({}, "milk", 150)).toEqual({ milk: 99 });
    expect(setCartQuantity({}, "milk", 2.9)).toEqual({ milk: 2 });
  });

  it("يحسب إجمالي عدد الوحدات في السلة", () => {
    expect(cartUnitCount({ milk: 2, rice: 5 })).toBe(7);
    expect(cartUnitCount({})).toBe(0);
  });

  it("يبني سطور السلة من المنتجات الموجودة فقط", () => {
    expect(buildCartLines(products, { milk: 2, missing: 4 })).toEqual([
      { ...products[0], quantity: 2 },
    ]);
  });

  it("يحسب الإجمالي والتوفير والكاش باك", () => {
    const totals = calculateCartTotals(buildCartLines(products, { milk: 2, rice: 1 }));
    expect(totals).toEqual({ subtotal: 40, total: 34, savings: 6, cashback: 1.16 });
  });

  it("يسمح بإجمالي يساوي الحد ويمنع ما يتجاوزه", () => {
    expect(isCartOverLimit(100, 100)).toBe(false);
    expect(isCartOverLimit(100.01, 100)).toBe(true);
  });

  it("يبني السلة المقترحة ويطبق حدود الكمية", () => {
    expect(buildRecommendedCart([{ id: "milk", qty: 0 }, { id: "rice", qty: 12 }])).toEqual({
      milk: 1,
      rice: 5,
    });
  });

  it("يبني عناصر طلب صالحة من السلة", () => {
    expect(buildOrderItems({ milk: 2, rice: 1, invalid: 0 })).toEqual([
      { productId: "milk", quantity: 2 },
      { productId: "rice", quantity: 1 },
    ]);
  });

  it("يحفظ السلة ويستعيدها", () => {
    const cart = { milk: 2, rice: 1 };
    expect(parseCart(serializeCart(cart))).toEqual(cart);
  });

  it("يتعامل بأمان مع التخزين التالف والقيم غير الصالحة", () => {
    expect(parseCart("not-json")).toEqual({});
    expect(parseCart(JSON.stringify({ milk: -2, rice: "3", valid: 4.8 }))).toEqual({ valid: 4 });
  });
});
