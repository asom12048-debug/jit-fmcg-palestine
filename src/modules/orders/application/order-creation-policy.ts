import { sameOrderIntent, type OrderIntent } from "../domain/order-idempotency";
import { checkOrderFrequency, type OrderLimitViolation } from "../domain/order-limits";

export type OrderCreationViolation = "IDEMPOTENCY_KEY_CONFLICT" | "DUPLICATE_PRODUCT" | OrderLimitViolation;

export class OrderCreationPolicyError extends Error {
  constructor(public readonly code: OrderCreationViolation) {
    super(code);
    this.name = "OrderCreationPolicyError";
  }
}

/** Application decision for a previously used idempotency key. */
export function assertReplayIntent(original: OrderIntent, requested: OrderIntent): void {
  if (!sameOrderIntent(original, requested)) throw new OrderCreationPolicyError("IDEMPOTENCY_KEY_CONFLICT");
}

/** Application coordination of frequency and duplicate-product policies. */
export function assertOrderEligibility(input: Readonly<{
  dailyCount: number;
  dailyLimit: number;
  lastOrderAt: Date | null;
  cooldownMinutes: number;
  now: Date;
  items: readonly { productId: string }[];
}>): void {
  const violation = checkOrderFrequency(input);
  if (violation) throw new OrderCreationPolicyError(violation);
  if (new Set(input.items.map(item => item.productId)).size !== input.items.length) {
    throw new OrderCreationPolicyError("DUPLICATE_PRODUCT");
  }
}
