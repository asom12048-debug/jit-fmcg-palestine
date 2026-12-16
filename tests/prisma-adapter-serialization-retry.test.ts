import { describe, expect, it } from "vitest";
import { isPrismaCode, withTransactionRetry } from "@/lib/prisma-errors";

function adapterConflict(originalCode = "40001", kind = "TransactionWriteConflict") {
  return Object.assign(new Error("DriverAdapterError: TransactionWriteConflict"), {
    code: "P2010",
    meta: { driverAdapterError: { cause: { originalCode, kind } } },
  });
}

describe("PostgreSQL adapter serialization conflict", () => {
  it("recognizes nested 40001 as P2034 without broadening unrelated error codes", () => {
    expect(isPrismaCode(adapterConflict(), "P2034")).toBe(true);
    expect(isPrismaCode(adapterConflict("23505"), "P2034")).toBe(false);
    expect(isPrismaCode(adapterConflict("40001", "Other"), "P2034")).toBe(false);
    expect(isPrismaCode(adapterConflict(), "P2002")).toBe(false);
  });

  it("retries a failed complete operation and returns its successful result", async () => {
    let attempts = 0;
    const result = await withTransactionRetry(async () => {
      attempts++;
      if (attempts === 1) throw adapterConflict();
      return "committed";
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 });
    expect(result).toBe("committed");
    expect(attempts).toBe(2);
  });

  it("does not retry unrelated adapter errors and caps exhausted conflicts", async () => {
    let attempts = 0;
    await expect(withTransactionRetry(async () => {
      attempts++;
      throw adapterConflict("23505");
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 })).rejects.toThrow();
    expect(attempts).toBe(1);
    attempts = 0;
    await expect(withTransactionRetry(async () => {
      attempts++;
      throw adapterConflict();
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 })).rejects.toThrow();
    expect(attempts).toBe(3);
  });
});
