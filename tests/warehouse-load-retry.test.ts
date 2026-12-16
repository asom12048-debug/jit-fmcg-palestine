import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { withTransactionRetry } from "@/lib/prisma-errors";

const route = readFileSync("src/app/api/admin/warehouse/orders/[orderId]/load/route.ts", "utf8");

// Static route contract complements the PostgreSQL P2034 tests in tests/integration.
describe("warehouse load serializable retry contract", () => {
  it("wraps the entire transaction, not individual inventory writes", () => {
    expect(route).toContain("withTransactionRetry(() => prisma.$transaction(async tx => {");
    expect(route).toContain('isolationLevel: "Serializable"');
    const retryStart = route.indexOf("withTransactionRetry(() => prisma.$transaction");
    const runCreate = route.indexOf("tx.deliveryRun.create(");
    const stockMove = route.indexOf("tx.stockMovement.createMany(");
    const completed = route.indexOf("tx.orderFulfillment.updateMany(");
    const transactionEnd = route.indexOf('}, { isolationLevel: "Serializable" }));');
    expect(retryStart).toBeGreaterThan(-1);
    expect(runCreate).toBeGreaterThan(retryStart);
    expect(stockMove).toBeGreaterThan(runCreate);
    expect(completed).toBeGreaterThan(stockMove);
    expect(transactionEnd).toBeGreaterThan(completed);
  });

  it("maps exhausted serialization conflicts to a distinct HTTP 409 error", () => {
    expect(route).toContain('if (isPrismaCode(error, "P2034")) throw new HttpError(409, "WAREHOUSE_LOAD_CONFLICT_RETRY")');
  });

  it("retries a failed transaction callback and stops after the configured limit", async () => {
    const conflict = Object.assign(new Error("serialization conflict"), { code: "P2034" });
    let attempts = 0;
    const success = await withTransactionRetry(async () => {
      attempts += 1;
      if (attempts === 1) throw conflict;
      return "loaded";
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 });
    expect(success).toBe("loaded");
    expect(attempts).toBe(2);

    attempts = 0;
    await expect(withTransactionRetry(async () => {
      attempts += 1;
      throw conflict;
    }, { maxAttempts: 3, baseDelayMs: 0, jitterMs: 0 })).rejects.toBe(conflict);
    expect(attempts).toBe(3);
  });
});
