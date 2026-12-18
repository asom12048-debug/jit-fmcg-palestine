import { D, money, netPrice, pct } from "@/lib/money";

export type PricedProduct = { id: string; wholesalePrice: Parameters<typeof D>[0]; discountPercentage: Parameters<typeof D>[0]; cashbackPercentage: Parameters<typeof D>[0] };
export type RequestedItem = { productId: string; quantity: number };

/** Pure calculation: no database access, HTTP state, or mutation of input. */
export function priceOrder(items: readonly RequestedItem[], products: readonly PricedProduct[]) {
  const byId = new Map(products.map(product => [product.id, product]));
  let subtotal = D(0), saved = D(0), earned = D(0);
  const lines = items.map(item => {
    const product = byId.get(item.productId);
    if (!product) throw new Error("Missing priced product");
    const net = netPrice(product.wholesalePrice, product.discountPercentage);
    const quantity = D(item.quantity);
    subtotal = subtotal.add(net.mul(quantity));
    saved = saved.add(D(product.wholesalePrice).sub(net).mul(quantity));
    const cashback = pct(net, product.cashbackPercentage).mul(quantity).toDecimalPlaces(4);
    earned = earned.add(cashback);
    return { productId: product.id, quantity: item.quantity, unitWholesalePrice: product.wholesalePrice, appliedDiscountPct: product.discountPercentage, unitNetPrice: net, cashbackPct: product.cashbackPercentage, earnedCashbackAmount: cashback };
  });
  return { lines, subtotal: money(subtotal), saved: money(saved), earned: earned.toDecimalPlaces(4) };
}
