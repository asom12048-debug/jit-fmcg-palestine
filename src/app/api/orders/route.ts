import { Prisma } from "@/generated/prisma/client";
import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D, money, netPrice, pct } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive().max(999) })).min(1).max(100), redeemCashback: z.boolean().default(false), idempotencyKey: z.string().uuid() });
function startOfToday() { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); }
function serializeOrder<T extends { subtotalAmount: { toString(): string }; totalDiscountSaved: { toString(): string }; totalCashbackEarned: { toString(): string }; redeemedCashback: { toString(): string }; finalPayableCod: { toString(): string } }>(order: T) { return { ...order, subtotalAmount: order.subtotalAmount.toString(), totalDiscountSaved: order.totalDiscountSaved.toString(), totalCashbackEarned: order.totalCashbackEarned.toString(), redeemedCashback: order.redeemedCashback.toString(), finalPayableCod: order.finalPayableCod.toString() }; }

export async function POST(request: Request) {
  try {
    const session = await requireRole(["RETAILER"]); const input = schema.parse(await request.json());
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { items: true } });
    if (existing) return apiSuccess({ order: serializeOrder(existing), replayed: true }, { request });
    const result = await prisma.$transaction(async (transaction) => {
      const store = await transaction.retailerStore.findUnique({ where: { ownerId: session.user.id } }); if (!store?.isActive) throw new HttpError(403, "RETAILER_STORE_INACTIVE");
      const [today, lastOrder] = await Promise.all([transaction.order.aggregate({ where: { retailerId: store.id, createdAt: { gte: startOfToday() } }, _count: true, _sum: { finalPayableCod: true } }), transaction.order.findFirst({ where: { retailerId: store.id }, orderBy: { createdAt: "desc" } })]);
      if (today._count >= store.dailyOrderLimit) throw new HttpError(429, "DAILY_ORDER_LIMIT_REACHED"); if (lastOrder && Date.now() - lastOrder.createdAt.getTime() < store.orderCooldownMinutes * 60_000) throw new HttpError(429, "ORDER_COOLDOWN_ACTIVE");
      const ids = [...new Set(input.items.map((item) => item.productId))]; const products = await transaction.product.findMany({ where: { id: { in: ids }, isActive: true } }); if (products.length !== ids.length) throw new HttpError(400, "INVALID_PRODUCT");
      let subtotal = D(0), saved = D(0), earned = D(0); const lines = input.items.map((item) => { const product = products.find((candidate) => candidate.id === item.productId)!; const net = netPrice(product.wholesalePrice, product.discountPercentage); const quantity = D(item.quantity); subtotal = subtotal.add(net.mul(quantity)); saved = saved.add(product.wholesalePrice.sub(net).mul(quantity)); const cashback = pct(net, product.cashbackPercentage).mul(quantity).toDecimalPlaces(4); earned = earned.add(cashback); return { productId: product.id, quantity: item.quantity, unitWholesalePrice: product.wholesalePrice, appliedDiscountPct: product.discountPercentage, unitNetPrice: net, cashbackPct: product.cashbackPercentage, earnedCashbackAmount: cashback }; });
      subtotal = money(subtotal); saved = money(saved); const redeemed = input.redeemCashback ? Prisma.Decimal.min(D(store.cashbackBalance), subtotal) : D(0); const finalPayable = money(subtotal.sub(redeemed)); if (D(today._sum.finalPayableCod ?? 0).add(finalPayable).gt(store.maxDailySpend)) throw new HttpError(422, "DAILY_SPEND_LIMIT_EXCEEDED");
      const order = await transaction.order.create({ data: { idempotencyKey: input.idempotencyKey, retailerId: store.id, subtotalAmount: subtotal, totalDiscountSaved: saved, totalCashbackEarned: earned.toDecimalPlaces(4), redeemedCashback: redeemed.toDecimalPlaces(4), finalPayableCod: finalPayable, items: { createMany: { data: lines } } }, include: { items: true } });
      if (redeemed.gt(0)) { await transaction.retailerStore.update({ where: { id: store.id }, data: { cashbackBalance: { decrement: redeemed } } }); await transaction.cashbackLedger.create({ data: { retailerId: store.id, orderId: order.id, type: "REDEEMED", amount: redeemed } }); }
      return order;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return apiSuccess({ order: serializeOrder(result), replayed: false }, { request, status: 201 });
  } catch (error) { return apiError(error, request); }
}

export async function GET(request: Request) {
  try {
    const session = await requireRole(["RETAILER", "ADMIN", "ACCOUNTANT"]); const where = session.user.role === "RETAILER" ? { retailer: { ownerId: session.user.id } } : {};
    const rows = await prisma.order.findMany({ where, include: { retailer: true, items: { include: { product: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
    return apiSuccess(rows.map(serializeOrder), { request });
  } catch (error) { return apiError(error, request); }
}
