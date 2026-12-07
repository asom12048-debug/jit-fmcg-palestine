export type CartState = Record<string, number>;

export type CartProduct = {
  id: string;
  wholesalePrice: string | number;
  netPrice: string | number;
  cashbackPercentage: string | number;
};

export type CartLine<T extends CartProduct = CartProduct> = T & { quantity: number };
export type CartRecommendation = { id: string; qty: number };

export const MAX_CART_QUANTITY = 99;
export const MAX_RECOMMENDED_QUANTITY = 5;

export function setCartQuantity(cart: CartState, productId: string, quantity: number): CartState {
  const next = { ...cart };
  if (!Number.isFinite(quantity) || quantity <= 0) delete next[productId];
  else next[productId] = Math.min(Math.floor(quantity), MAX_CART_QUANTITY);
  return next;
}

export function cartUnitCount(cart: CartState): number {
  return Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
}

export function buildCartLines<T extends CartProduct>(products: T[], cart: CartState): CartLine<T>[] {
  return products
    .filter((product) => (cart[product.id] ?? 0) > 0)
    .map((product) => ({ ...product, quantity: cart[product.id] }));
}

export function calculateCartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((sum, line) => sum + Number(line.wholesalePrice) * line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + Number(line.netPrice) * line.quantity, 0);
  const cashback = lines.reduce(
    (sum, line) => sum + Number(line.netPrice) * line.quantity * Number(line.cashbackPercentage) / 100,
    0,
  );
  return {
    subtotal: Number(subtotal.toFixed(2)),
    total: Number(total.toFixed(2)),
    savings: Number((subtotal - total).toFixed(2)),
    cashback: Number(cashback.toFixed(4)),
  };
}

export function isCartOverLimit(total: number, remainingDailySpend: number): boolean {
  return total > remainingDailySpend;
}

export function buildRecommendedCart(recommendations: CartRecommendation[]): CartState {
  return recommendations.reduce<CartState>((cart, item) => {
    cart[item.id] = Math.min(Math.max(Math.floor(item.qty), 1), MAX_RECOMMENDED_QUANTITY);
    return cart;
  }, {});
}

export function buildOrderItems(cart: CartState) {
  return Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([productId, quantity]) => ({ productId, quantity }));
}

export function serializeCart(cart: CartState): string {
  return JSON.stringify(cart);
}

export function parseCart(raw: string | null): CartState {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.entries(parsed).reduce<CartState>((cart, [id, quantity]) => {
      if (typeof quantity === "number" && Number.isFinite(quantity) && quantity > 0) {
        cart[id] = Math.min(Math.floor(quantity), MAX_CART_QUANTITY);
      }
      return cart;
    }, {});
  } catch {
    return {};
  }
}
