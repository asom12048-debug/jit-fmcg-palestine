import type { OrderIntentItem } from "../domain/order-idempotency";

/** Decimal values cross the port as strings to avoid leaking Prisma types. */
export interface OrderStoreSnapshot {
  id: string;
  isActive: boolean;
  dailyOrderLimit: number;
  orderCooldownMinutes: number;
  maxDailySpend: string;
  cashbackBalance: string;
}
export interface ExistingOrderIntent {
  id: string;
  retailerId: string;
  redeemCashbackRequested: boolean;
  items: readonly OrderIntentItem[];
}
export interface OrderActivitySnapshot {
  dailyCount: number;
  dailyPayable: string;
  lastOrderAt: Date | null;
}
export interface OrderProductSnapshot {
  id: string;
  wholesalePrice: string;
  discountPercentage: string;
  cashbackPercentage: string;
}
export interface NewOrderLine {
  productId: string;
  quantity: number;
  unitWholesalePrice: string;
  appliedDiscountPct: string;
  unitNetPrice: string;
  cashbackPct: string;
  earnedCashbackAmount: string;
}
export interface NewOrderRecord {
  idempotencyKey: string;
  redeemCashbackRequested: boolean;
  retailerId: string;
  subtotalAmount: string;
  totalDiscountSaved: string;
  totalCashbackEarned: string;
  redeemedCashback: string;
  finalPayableCod: string;
  items: readonly NewOrderLine[];
}

/** Every method is executed on the SAME transaction, not the global client. */
export interface OrderTransaction<TOrder> {
  findStoreByOwner(ownerId: string): Promise<OrderStoreSnapshot | null>;
  findOrderByKey(key: string): Promise<TOrder | null>;
  findOriginalIntent(orderId: string): Promise<ExistingOrderIntent>;
  getActivity(retailerId: string, dayStart: Date): Promise<OrderActivitySnapshot>;
  findActiveProducts(productIds: readonly string[]): Promise<OrderProductSnapshot[]>;
  getUnlockedReward(retailerId: string): Promise<string>;
  insertOrder(record: NewOrderRecord): Promise<TOrder>;
  /** Atomically debit unlocked rewards, retailer balance and append ledger entry. */
  redeemReward(retailerId: string, orderId: string, amount: string): Promise<boolean>;
}

/** Callback must settle before commit; rejection rolls back the whole unit of work. */
export interface OrderTransactionRunner<TOrder> {
  withTransaction<TResult>(work: (transaction: OrderTransaction<TOrder>) => Promise<TResult>): Promise<TResult>;
}
