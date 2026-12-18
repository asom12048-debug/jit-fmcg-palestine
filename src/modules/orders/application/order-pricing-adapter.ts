import { D, money, netPrice, pct } from "@/lib/money";
import type { PricingArithmetic } from "../domain/order-pricing";

/** Preserve the existing Decimal implementation and rounding at the application boundary. */
export const orderPricingArithmetic: PricingArithmetic<ReturnType<typeof D>> = {
  decimal: value => D(value),
  money: value => money(value),
  netPrice: (wholesale, discount) => netPrice(wholesale, discount),
  pct: (base, percentage) => pct(base, percentage),
};
