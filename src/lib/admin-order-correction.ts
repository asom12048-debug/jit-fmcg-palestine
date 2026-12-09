import { Prisma } from "@/generated/prisma/client";
import { D, money, pct } from "@/lib/money";

export type CorrectionGuard = { status: string; shiftId: string | null; redeemCashbackRequested: boolean; redeemedCashback: Prisma.Decimal; linked: boolean };
export function canCorrectOrder(order: CorrectionGuard) {
 return order.status === "PENDING_PROCUREMENT" && !order.shiftId && !order.linked && !order.redeemCashbackRequested && order.redeemedCashback.eq(0);
}
export type CorrectionLine = { id: string; quantity: number; unitNetPrice: Prisma.Decimal; unitWholesalePrice: Prisma.Decimal; cashbackPct: Prisma.Decimal };
export function priceCorrection(items: readonly CorrectionLine[], input: ReadonlyMap<string, number>) {
 if (!items.length || input.size !== items.length) return null;
 let subtotal = D(0), discount = D(0), earned = D(0);
 const lines = [];
 for (const item of items) {
  const quantity = input.get(item.id);
  if (quantity === undefined || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) return null;
  const cashback = pct(item.unitNetPrice, item.cashbackPct).mul(quantity).toDecimalPlaces(4);
  subtotal = subtotal.add(item.unitNetPrice.mul(quantity));
  discount = discount.add(item.unitWholesalePrice.sub(item.unitNetPrice).mul(quantity));
  earned = earned.add(cashback);
  lines.push({ id: item.id, quantity, earnedCashbackAmount: cashback });
 }
 return { lines, subtotalAmount: money(subtotal), totalDiscountSaved: money(discount), totalCashbackEarned: earned.toDecimalPlaces(4), finalPayableCod: money(subtotal) };
}

export async function correctionHasLinks(tx: Pick<Prisma.TransactionClient, "$queryRaw">, id: string) {
 const [row] = await tx.$queryRaw<{ linked: boolean }[]>`SELECT EXISTS (SELECT 1 FROM "OrderFulfillment" WHERE "orderId" = ${id}) OR EXISTS (SELECT 1 FROM "DeliveryStop" WHERE "orderId" = ${id}) OR EXISTS (SELECT 1 FROM "CashbackLedger" WHERE "orderId" = ${id}) AS linked`;
 return row?.linked ?? true;
}
