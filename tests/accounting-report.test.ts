import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { financePage, financePeriod, financialSales } from "../src/lib/accounting-report";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); mocks.sql.mockResolvedValue([]); });

describe("accounting report", () => {
 it("authorizes financial reads before executing either query", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(financialSales("30", "1")).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN", "ACCOUNTANT"]);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("uses delivered orders and keeps posted collections separate", async () => {
  await financialSales("7", "2", "screen", new Date("2026-01-08T00:00:00Z"));
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual([new Date("2026-01-01T00:00:00Z"), new Date("2026-01-08T00:00:00Z"), 26, 25]);
  expect(mocks.sql.mock.calls[0][0].join("")).toContain(`'DELIVERED_PAID','DELIVERED_CREDIT'`);
  expect(mocks.sql.mock.calls[1][0].join("")).toContain(`c."type" = 'DELIVERY_COLLECTION'`);
 });
 it("exports from offset zero without running the totals query", async () => {
  await financialSales("90", "2", "export");
  expect(mocks.sql).toHaveBeenCalledTimes(1);
  expect(mocks.sql.mock.calls[0].slice(-2)).toEqual([5001, 0]);
  expect(financePeriod("-1")).toBe(30);
  expect(financePage(["2"])).toBe(1);
 });
});
