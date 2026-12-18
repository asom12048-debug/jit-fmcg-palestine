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
  const sorted = (items: readonly OrderIntentItem[]) => [...items].sort((a, b) => a.productId.localeCompare(b.productId));
  const left = sorted(original.items);
  const right = sorted(requested.items);
  return left.every((item, index) => item.productId === right[index].productId && item.quantity === right[index].quantity);
}
