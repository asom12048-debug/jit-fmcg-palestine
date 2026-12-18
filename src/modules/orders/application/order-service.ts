import type { z } from "zod";
import { createOrderRequestSchema } from "@/contracts/api";
import { HttpError } from "@/lib/authorize";
import { D, money } from "@/lib/money";
import { assertOrderEligibility, assertReplayIntent, OrderCreationPolicyError } from "./order-creation-policy";
import type { OrderRepository } from "./order-repository-port";
import type { OrderTransactionRunner } from "./order-transaction-port";
import { exceedsDailySpend } from "../domain/order-limits";
import { priceOrder } from "../domain/order-pricing";

export type CreateOrderInput = z.infer<typeof createOrderRequestSchema>;

/** Application use case; all reads and writes for a new order share one transaction. */
export function createOrderService<TOrder extends { id: string }>(repository: OrderRepository<TOrder>, runner?: OrderTransactionRunner<TOrder>) {
  return {
    async createOrder(ownerId: string, input: CreateOrderInput) {
      if (!runner) return repository.create(ownerId, input);
      try {
        return await runner.withTransaction(async tx => {
          const store = await tx.findStoreByOwner(ownerId);
          if (!store?.isActive) throw new HttpError(403, "RETAILER_STORE_INACTIVE");
          const existing = await tx.findOrderByKey(input.idempotencyKey);
          if (existing) {
            const intent = await tx.findOriginalIntent(existing.id);
            assertReplayIntent(
              { retailerId: intent.retailerId, redeemCashback: intent.redeemCashbackRequested, items: intent.items },
              { retailerId: store.id, redeemCashback: input.redeemCashback, items: input.items },
            );
            return { order: existing, replayed: true as const };
          }
          const now = new Date();
          const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const activity = await tx.getActivity(store.id, dayStart);
          assertOrderEligibility({ dailyCount: activity.dailyCount, dailyLimit: store.dailyOrderLimit, lastOrderAt: activity.lastOrderAt, cooldownMinutes: store.orderCooldownMinutes, now: new Date(), items: input.items });
          const ids = [...new Set(input.items.map(item => item.productId))];
          const products = await tx.findActiveProducts(ids);
          if (products.length !== ids.length) throw new HttpError(400, "INVALID_PRODUCT");
          const { lines, subtotal, saved, earned } = priceOrder(input.items, products);
          const available = input.redeemCashback ? D(await tx.getUnlockedReward(store.id)) : D(0);
          if (input.redeemCashback && available.lte(0)) throw new HttpError(422, "حوّل المكافآت المثبتة إلى رصيد شراء قبل استخدامها.");
          const redeemed = D(Math.min(0, 0)); // overwritten below using exact decimal comparisons
          const reward = [available, D(store.cashbackBalance), subtotal].reduce((min, value) => value.lt(min) ? value : min);
          const finalPayable = money(subtotal.sub(reward));
          if (exceedsDailySpend(D(activity.dailyPayable), finalPayable, D(store.maxDailySpend))) throw new HttpError(422, "DAILY_SPEND_LIMIT_EXCEEDED");
          const created = await tx.insertOrder({
            idempotencyKey: input.idempotencyKey, redeemCashbackRequested: input.redeemCashback, retailerId: store.id,
            subtotalAmount: subtotal.toString(), totalDiscountSaved: saved.toString(), totalCashbackEarned: earned.toString(),
            redeemedCashback: reward.toDecimalPlaces(4).toString(), finalPayableCod: finalPayable.toString(),
            items: lines.map(line => ({ productId: line.productId, quantity: line.quantity, unitWholesalePrice: D(line.unitWholesalePrice).toString(), appliedDiscountPct: D(line.appliedDiscountPct).toString(), unitNetPrice: line.unitNetPrice.toString(), cashbackPct: D(line.cashbackPct).toString(), earnedCashbackAmount: line.earnedCashbackAmount.toString() })),
          });
          if (reward.gt(0) && !await tx.redeemReward(store.id, created.id, reward.toString())) {
            throw new HttpError(409, "رصيد الشراء تغيّر. راجع السلة وحاول مجددًا.");
          }
          return { order: created, replayed: false as const };
        });
      } catch (error) {
        if (error instanceof OrderCreationPolicyError) throw new HttpError(error.code === "DUPLICATE_PRODUCT" ? 400 : error.code === "IDEMPOTENCY_KEY_CONFLICT" ? 409 : 429, error.code);
        throw error;
      }
    },
    listOrders(role: "RETAILER" | "ADMIN", ownerId: string) { return repository.list(role, ownerId); },
  };
}
