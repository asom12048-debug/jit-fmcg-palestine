export type OrderLimitViolation = "DAILY_ORDER_LIMIT_REACHED" | "ORDER_COOLDOWN_ACTIVE";

/** Pure policy: caller supplies the clock and the database aggregate snapshot. */
export function checkOrderFrequency(input: Readonly<{
  dailyCount: number;
  dailyLimit: number;
  lastOrderAt: Date | null;
  cooldownMinutes: number;
  now: Date;
}>): OrderLimitViolation | null {
  if (input.dailyCount >= input.dailyLimit) return "DAILY_ORDER_LIMIT_REACHED";
  if (input.lastOrderAt && input.now.getTime() - input.lastOrderAt.getTime() < input.cooldownMinutes * 60_000) return "ORDER_COOLDOWN_ACTIVE";
  return null;
}

/** Preserves the existing strict greater-than daily spending boundary. */
export function exceedsDailySpend(currentTotal: { add(value: unknown): { gt(value: unknown): boolean } }, nextAmount: unknown, maximum: unknown): boolean {
  return currentTotal.add(nextAmount).gt(maximum);
}
