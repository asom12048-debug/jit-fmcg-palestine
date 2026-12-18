import type { SafeOrder } from "../infrastructure/order-record";

export function serializeOrder(order: SafeOrder) {
  return {
    id: order.id, status: order.status,
    subtotalAmount: order.subtotalAmount.toString(), totalDiscountSaved: order.totalDiscountSaved.toString(),
    totalCashbackEarned: order.totalCashbackEarned.toString(), redeemedCashback: order.redeemedCashback.toString(),
    finalPayableCod: order.finalPayableCod.toString(), deliveredAt: order.deliveredAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(), retailer: order.retailer,
    items: order.items.map(item => ({ id: item.id, productId: item.productId, quantity: item.quantity, unitNetPrice: item.unitNetPrice.toString(), earnedCashbackAmount: item.earnedCashbackAmount.toString(), product: item.product })),
  };
}
