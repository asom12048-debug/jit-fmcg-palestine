import { describe, expect, it } from "vitest";
import { isPrismaCode, withTransactionRetry } from "@/lib/prisma-errors";

const conflict = () => Object.assign(new Error("Serialization conflict"), { code: "P2034" });

describe("TX-02 exhausted retry and TX-03 replay contracts", () => {
  it("TX-02 stops after exactly three failed full operations", async () => {
    let attempts = 0;
    const failure = conflict();
    await expect(withTransactionRetry(async () => {
      attempts++;
      throw failure;
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 })).rejects.toBe(failure);
    expect(attempts).toBe(3);
    expect(isPrismaCode(failure, "P2034")).toBe(true);
  });

  it("TX-02 does not retry an unrelated failure", async () => {
    let attempts = 0;
    await expect(withTransactionRetry(async () => {
      attempts++;
      throw new Error("NON_RETRYABLE");
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 })).rejects.toThrow("NON_RETRYABLE");
    expect(attempts).toBe(1);
  });

  it("TX-03 returns a successful result after one failed transaction attempt", async () => {
    let attempts = 0;
    const result = await withTransactionRetry(async () => {
      attempts++;
      if (attempts === 1) throw conflict();
      return { status: "COMMITTED", movementCount: 1 };
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 });
    expect(result).toEqual({ status: "COMMITTED", movementCount: 1 });
    expect(attempts).toBe(2);
  });
});
