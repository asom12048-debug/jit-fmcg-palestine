export type CartState = Record<string, number>;

export type ClearedCartSnapshot = {
  cart: CartState;
  redeemCashback: boolean;
};

export function createCartSnapshot(cart: CartState, redeemCashback: boolean): ClearedCartSnapshot | null {
  if (Object.keys(cart).length === 0) return null;
  return { cart: { ...cart }, redeemCashback };
}

export function restoreCartSnapshot(snapshot: ClearedCartSnapshot | null): ClearedCartSnapshot | null {
  if (!snapshot || Object.keys(snapshot.cart).length === 0) return null;
  return { cart: { ...snapshot.cart }, redeemCashback: snapshot.redeemCashback };
}
