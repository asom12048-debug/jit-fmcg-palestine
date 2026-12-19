import { D, money, netPrice, pct } from "@/lib/money";
import type { OrderArithmetic } from "../application/order-service";

/** Prisma Decimal stays in infrastructure, preserving the existing rounding semantics. */
export const orderPricingArithmetic: OrderArithmetic<ReturnType<typeof D>> = {
  decimal: value => D(value),
  money: value => money(value),
  netPrice: (wholesale, discount) => netPrice(wholesale, discount),
  pct: (base, percentage) => pct(base, percentage),
};
