import { Prisma } from "@/generated/prisma/client";
import { createOrderRequestSchema } from "@/contracts/api";
import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D, money, netPrice, pct } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { isPrismaCode, withTransactionRetry } from "@/lib/prisma-errors";
import { unlockedReward } from "@/lib/reward-unlock";

function startOfToday() { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); }
const orderSelect = {
  id: true, status: true, subtotalAmount: true, totalDiscountSaved: true,
  totalCashbackEarned: true, redeemedCashback: true, finalPayableCod: true,
  deliveredAt: true, createdAt: true,
  retailer: { select: { id: true, shopName: true, city: true, zone: true } },
  items: { select: { id: true, productId: true, quantity: true, unitNetPrice: true, earnedCashbackAmount: true, product: { select: { name: true, unitSize: true } } } },
} satisfies Prisma.OrderSelect;
type SafeOrder = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;
function serializeOrder(order: SafeOrder) {
  return {
    id: order.id, status: order.status,
    subtotalAmount: order.subtotalAmount.toString(), totalDiscountSaved: order.totalDiscountSaved.toString(),
    totalCashbackEarned: order.totalCashbackEarned.toString(), redeemedCashback: order.redeemedCashback.toString(),
    finalPayableCod: order.finalPayableCod.toString(), deliveredAt: order.deliveredAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(), retailer: order.retailer,
    items: order.items.map(item => ({ id: item.id, productId: item.productId, quantity: item.quantity, unitNetPrice: item.unitNetPrice.toString(), earnedCashbackAmount: item.earnedCashbackAmount.toString(), product: item.product })),
  };
}

export async function POST(request: Request) {
  try {
    const session = await requireRole(["RETAILER"]);
    const input = createOrderRequestSchema.parse(await request.json());
    // Retry the entire transaction, including limit checks and reward redemption.
    // Never retry only the insert or the ledger write.
    let result;
    try {
      result = await withTransactionRetry(() => prisma.$transaction(async (transaction) => {
        const store = await transaction.retailerStore.findUnique({ where: { ownerId: session.user.id } });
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
        let subtotal = D(0), saved = D(0), earned = D(0);
        const lines = input.items.map(item => {
          const product = products.find(candidate => candidate.id === item.productId)!;
          const net = netPrice(product.wholesalePrice, product.discountPercentage);
          const quantity = D(item.quantity);
          subtotal = subtotal.add(net.mul(quantity)); saved = saved.add(product.wholesalePrice.sub(net).mul(quantity));
          const cashback = pct(net, product.cashbackPercentage).mul(quantity).toDecimalPlaces(4); earned = earned.add(cashback);
          return { productId: product.id, quantity: item.quantity, unitWholesalePrice: product.wholesalePrice, appliedDiscountPct: product.discountPercentage, unitNetPrice: net, cashbackPct: product.cashbackPercentage, earnedCashbackAmount: cashback };
        });
        subtotal = money(subtotal); saved = money(saved);
        const available = input.redeemCashback ? await unlockedReward(store.id, transaction) : D(0);
        if (input.redeemCashback && available.lte(0)) throw new HttpError(422, "حوّل المكافآت المثبتة إلى رصيد شراء قبل استخدامها.");
        const redeemed = Prisma.Decimal.min(available, D(store.cashbackBalance), subtotal);
        const finalPayable = money(subtotal.sub(redeemed));
        if (D(today._sum.finalPayableCod ?? 0).add(finalPayable).gt(store.maxDailySpend)) throw new HttpError(422, "DAILY_SPEND_LIMIT_EXCEEDED");
        const created = await transaction.order.create({ data: { idempotencyKey: input.idempotencyKey, redeemCashbackRequested: input.redeemCashback, retailerId: store.id, subtotalAmount: subtotal, totalDiscountSaved: saved, totalCashbackEarned: earned.toDecimalPlaces(4), redeemedCashback: redeemed.toDecimalPlaces(4), finalPayableCod: finalPayable, items: { createMany: { data: lines } } }, select: orderSelect });
        if (redeemed.gt(0)) {
          const changed = await transaction.$executeRaw`UPDATE "RetailerRewardUnlock" SET "amount" = "amount" - ${redeemed} WHERE "retailerId" = ${store.id} AND "amount" >= ${redeemed}`;
          if (changed !== 1) throw new HttpError(409, "رصيد الشراء تغيّر. راجع السلة وحاول مجددًا.");
          await transaction.retailerStore.update({ where: { id: store.id }, data: { cashbackBalance: { decrement: redeemed } } });
          await transaction.cashbackLedger.create({ data: { retailerId: store.id, orderId: created.id, type: "REDEEMED", amount: redeemed } });
        }
        return { order: created, replayed: false as const };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    } catch (error) {
      if (isPrismaCode(error, "P2034")) throw new HttpError(409, "ORDER_CONFLICT_RETRY");
      throw error;
    }
    return apiSuccess({ order: serializeOrder(result.order), replayed: result.replayed }, { request, status: result.replayed ? 200 : 201 });
  } catch (error) { return apiError(error, request); }
}

export async function GET(request: Request) {
  try {
    const session = await requireRole(["RETAILER", "ADMIN"]);
    const where = session.user.role === "RETAILER" ? { retailer: { ownerId: session.user.id } } : {};
    const rows = await prisma.order.findMany({ where, select: orderSelect, orderBy: { createdAt: "desc" }, take: 50 });
    return apiSuccess(rows.map(serializeOrder), { request });
  } catch (error) { return apiError(error, request); }
}
