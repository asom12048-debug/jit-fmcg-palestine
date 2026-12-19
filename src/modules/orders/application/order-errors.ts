export type OrderFailureCode =
  | "RETAILER_STORE_INACTIVE"
  | "INVALID_PRODUCT"
  | "DAILY_SPEND_LIMIT_EXCEEDED"
  | "REWARD_NOT_UNLOCKED"
  | "REWARD_BALANCE_CHANGED";

/** Application error independent of HTTP, Prisma and framework adapters. */
export class OrderUseCaseError extends Error {
  constructor(public readonly code: OrderFailureCode) {
    super(code);
    this.name = "OrderUseCaseError";
  }
}
