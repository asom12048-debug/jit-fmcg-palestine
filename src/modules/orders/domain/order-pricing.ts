export type RequestedItem = Readonly<{ productId: string; quantity: number }>;
export type PricedProduct = Readonly<{ id: string; wholesalePrice: string; discountPercentage: string; cashbackPercentage: string }>;

/** Minimal decimal behavior needed by pricing, independent of any ORM or arithmetic library. */
export interface PricingDecimal<T> {
  add(value: T): T;
  sub(value: T): T;
  mul(value: T): T;
  toDecimalPlaces(places: number): T;
  toString(): string;
}

/** The application supplies an implementation with the existing financial rounding policy. */
export interface PricingArithmetic<T extends PricingDecimal<T>> {
  decimal(value: string | number): T;
  money(value: T): T;
  netPrice(wholesale: string, discount: string): T;
  pct(base: T, percentage: string): T;
}

/** Pure order calculation: no database, HTTP or Prisma dependency. */
export function priceOrder<T extends PricingDecimal<T>>(
  items: readonly RequestedItem[],
  products: readonly PricedProduct[],
  arithmetic: PricingArithmetic<T>,
) {
  const byId = new Map(products.map(product => [product.id, product]));
  let subtotal = arithmetic.decimal(0);
  let saved = arithmetic.decimal(0);
  let earned = arithmetic.decimal(0);
  const lines = items.map(item => {
    const product = byId.get(item.productId);
    if (!product) throw new Error("Missing priced product");
    const net = arithmetic.netPrice(product.wholesalePrice, product.discountPercentage);
    const quantity = arithmetic.decimal(item.quantity);
    subtotal = subtotal.add(net.mul(quantity));
    saved = saved.add(arithmetic.decimal(product.wholesalePrice).sub(net).mul(quantity));
    const cashback = arithmetic.pct(net, product.cashbackPercentage).mul(quantity).toDecimalPlaces(4);
    earned = earned.add(cashback);
    return {
      productId: product.id, quantity: item.quantity,
      unitWholesalePrice: product.wholesalePrice,
      appliedDiscountPct: product.discountPercentage,
      unitNetPrice: net,
      cashbackPct: product.cashbackPercentage,
      earnedCashbackAmount: cashback,
    };
  });
  return { lines, subtotal: arithmetic.money(subtotal), saved: arithmetic.money(saved), earned: earned.toDecimalPlaces(4) };
}
