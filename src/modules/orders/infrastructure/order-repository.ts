import { Prisma } from "@/generated/prisma/client";
import { HttpError } from "@/lib/authorize";
import { D, money } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { unlockedReward } from "@/lib/reward-unlock";
import type { CreateOrderInput } from "../application/order-service";
import { priceOrder } from "../domain/order-pricing";
import { orderSelect } from "./order-record";

function startOfToday() { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); }

export async function createOrderInRepository(ownerId: string, input: CreateOrderInput) {
  return prisma.$transaction(async (transaction) => {
    const store = await transaction.retailerStore.findUnique({ where: { ownerId } });
    if (!store?.isActive) throw new HttpError(403, "RETAILER_STORE_INACTIVE");
    const existing = await transaction.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: orderSelect });
    if (existing) {
      const existingIntent = await transaction.order.findUniqueOrThrow({ where: { id: existing.id }, select: { retailerId: true, redeemCashbackRequested: true, items: { select: { productId: true, quantity: true } } } });
      if (existingIntent.retailerId !== store.id || existingIntent.redeemCashbackRequested !== input.redeemCashback) throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
      const requested = [...input.items].sort((a, b) => a.productId.localeCompare(b.productId));
      const recorded = existingIntent.items.map(item => ({ productId: item.productId, quantity: item.quantity })).sort((a, b) => a.productId.localeCompare(b.productId));
      if (JSON.stringify(requested) !== JSON.stringify(recorded)) throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
      return { order: existing, replayed: true as const };
    }
    const [today, lastOrder] = await Promise.all([
      transaction.order.aggregate({ where: { retailerId: store.id, createdAt: { gte: startOfToday() } }, _count: true, _sum: { finalPayableCod: true } }),
      transaction.order.findFirst({ where: { retailerId: store.id }, orderBy: { createdAt: "desc" } }),
    ]);
    if (today._count >= store.dailyOrderLimit) throw new HttpError(429, "DAILY_ORDER_LIMIT_REACHED");
    if (lastOrder && Date.now() - lastOrder.createdAt.getTime() < store.orderCooldownMinutes * 60_000) throw new HttpError(429, "ORDER_COOLDOWN_ACTIVE");
    const ids = [...new Set(input.items.map(item => item.productId))];
    if (ids.length !== input.items.length) throw new HttpError(400, "DUPLICATE_PRODUCT");
    const products = await transaction.product.findMany({ where: { id: { in: ids }, isActive: true } });
    if (products.length !== ids.length) throw new HttpError(400, "INVALID_PRODUCT");
    const { lines, subtotal, saved, earned } = priceOrder(input.items, products);
    const available = input.redeemCashback ? await unlockedReward(store.id, transaction) : D(0);
    if (input.redeemCashback && available.lte(0)) throw new HttpError(422, "حوّل المكافآت المثبتة إلى رصيد شراء قبل استخدامها.");
    const redeemed = Prisma.Decimal.min(available, D(store.cashbackBalance), subtotal);
    const finalPayable = money(subtotal.sub(redeemed));
    if (D(today._sum.finalPayableCod ?? 0).add(finalPayable).gt(store.maxDailySpend)) throw new HttpError(422, "DAILY_SPEND_LIMIT_EXCEEDED");
    const created = await transaction.order.create({ data: { idempotencyKey: input.idempotencyKey, redeemCashbackRequested: input.redeemCashback, retailerId: store.id, subtotalAmount: subtotal, totalDiscountSaved: saved, totalCashbackEarned: earned, redeemedCashback: redeemed.toDecimalPlaces(4), finalPayableCod: finalPayable, items: { createMany: { data: lines } } }, select: orderSelect });
    if (redeemed.gt(0)) {
      const changed = await transaction.$executeRaw`UPDATE "RetailerRewardUnlock" SET "amount" = "amount" - ${redeemed} WHERE "retailerId" = ${store.id} AND "amount" >= ${redeemed}`;
      if (changed !== 1) throw new HttpError(409, "رصيد الشراء تغيّر. راجع السلة وحاول مجددًا.");
      await transaction.retailerStore.update({ where: { id: store.id }, data: { cashbackBalance: { decrement: redeemed } } });
      await transaction.cashbackLedger.create({ data: { retailerId: store.id, orderId: created.id, type: "REDEEMED", amount: redeemed } });
    }
    return { order: created, replayed: false as const };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function listOrdersInRepository(role: "RETAILER" | "ADMIN", ownerId: string) {
  const where = role === "RETAILER" ? { retailer: { ownerId } } : {};
  return prisma.order.findMany({ where, select: orderSelect, orderBy: { createdAt: "desc" }, take: 50 });
}
