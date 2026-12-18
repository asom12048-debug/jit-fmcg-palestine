export type OrderIntentItem = Readonly<{ productId: string; quantity: number }>;
export type OrderIntent = Readonly<{
  retailerId: string;
  redeemCashback: boolean;
  items: readonly OrderIntentItem[];
}>;

/** Pure comparison of the original order intent; idempotency-key lookup remains in persistence. */
export function sameOrderIntent(original: OrderIntent, requested: OrderIntent): boolean {
  if (original.retailerId !== requested.retailerId || original.redeemCashback !== requested.redeemCashback) return false;
  if (original.items.length !== requested.items.length) return false;
  // Sort by both fields: duplicate product IDs can have different quantities.
  // Comparing only product IDs makes equivalent line permutations appear different.
  const sorted = (items: readonly OrderIntentItem[]) => [...items].sort((a, b) => {
    const byProduct = a.productId.localeCompare(b.productId);
    return byProduct || a.quantity - b.quantity;
  });
  const left = sorted(original.items);
  const right = sorted(requested.items);
  return left.every((item, index) => item.productId === right[index].productId && item.quantity === right[index].quantity);
}
