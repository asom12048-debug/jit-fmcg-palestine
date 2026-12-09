import { describe, expect, it } from "vitest";
import { catalogProductPath } from "../src/lib/catalog-product-path";
import { MAX_CART_QUANTITY, parseCart, serializeCart, setCartQuantity } from "../src/lib/cart";

describe("retailer product details", () => {
  it("encodes the ID as one catalog path segment", () => {
    expect(catalogProductPath("p1")).toBe("/retailer/catalog/p1");
    expect(catalogProductPath("p/1?#")).toBe("/retailer/catalog/p%2F1%3F%23");
  });
  it("uses the shared cart format and preserves other products when adding quantity", () => {
    const cart = parseCart('{"p1":98,"p2":2}');
    const result = setCartQuantity(cart, "p1", cart.p1 + 3);
    expect(parseCart(serializeCart(result))).toEqual({ p1: MAX_CART_QUANTITY, p2: 2 });
  });
});
