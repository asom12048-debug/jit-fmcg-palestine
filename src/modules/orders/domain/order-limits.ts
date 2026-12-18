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

/** Works with decimal values without importing the persistence library. */
export function exceedsDailySpend<T extends { add(value: T): T; gt(value: T): boolean }>(currentTotal: T, nextAmount: T, maximum: T): boolean {
  return currentTotal.add(nextAmount).gt(maximum);
}
