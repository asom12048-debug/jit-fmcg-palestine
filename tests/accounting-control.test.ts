import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error {} }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql, $transaction: mocks.transaction } }));
import { accountingControlRows, loadAccountingControl } from "../src/lib/accounting-control";
import { listReceivables } from "../src/lib/accounting-receivables";

beforeEach(() => {
 vi.resetAllMocks();
 mocks.role.mockResolvedValue({});
 mocks.sql.mockResolvedValue([]);
 mocks.transaction.mockImplementation((callback: (tx: { $queryRaw: typeof mocks.sql }) => unknown) => callback({ $queryRaw: mocks.sql }));
});

describe("accounting controls", () => {
 it("checks roles before reading balances or exporting receipts", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadAccountingControl({})).rejects.toThrow("denied");
  await expect(loadAccountingControl({ view: "receipts" }, "export")).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN", "ACCOUNTANT"]);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("preserves applied receipt filters in exports and ignores the page", async () => {
  const now = new Date("2026-01-08T00:00:00Z");
  mocks.sql.mockResolvedValue([{ id: "r", orderId: "o", shop: "محل", amount: "25.40", method: "BANK_TRANSFER", reference: "R-2", actor: "محاسب", createdAt: now }]);
  const report = await loadAccountingControl({ view: "receipts", q: "R-2", days: "7", method: "BANK_TRANSFER", page: "5" }, "export", now);
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual([new Date("2026-01-01T00:00:00Z"), now, "BANK_TRANSFER", "BANK_TRANSFER", "R-2", 5001, 0]);
  expect(accountingControlRows(report)[1]).toEqual([now.toISOString(), "محل", "o", "25.40", "تحويل بنكي", "R-2", "محاسب"]);
 });
 it("groups open amounts by store ID and uses the same store ID for drill-down totals and rows", async () => {
  await loadAccountingControl({ q: "محل" });
  expect(mocks.sql.mock.calls[0][0].join("")).toContain('GROUP BY "retailerId", shop');
  expect(mocks.sql.mock.calls[0][0].join("")).toContain('WHERE eligible AND remaining > 0');
  await listReceivables("", "open", "2", "store-a");
  expect(mocks.sql.mock.calls[1].slice(1)).toEqual(["store-a", "store-a"]);
  expect(mocks.sql.mock.calls[2].slice(1)).toEqual(["store-a", "store-a", "", "open", 26, 25]);
 });
});
