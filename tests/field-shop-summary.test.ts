import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { loadAgentShopTotals } from "../src/lib/field-shop-summary";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); });

describe("registered shop totals", () => {
 it("does not read any grouped shop data without admin access", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadAgentShopTotals()).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("counts actual enrollments across all pages and keeps zero-enrollment agents", async () => {
  const rows = [{ id: "a", name: "أ", enabled: true, total: 31n, activated: 21n, pending: 10n }, { id: "b", name: "ب", enabled: true, total: 0n, activated: 0n, pending: 0n }];
  mocks.query.mockResolvedValue(rows);
  expect(await loadAgentShopTotals()).toEqual(rows);
  const sql = mocks.query.mock.calls[0][0].join("");
  expect(sql).toContain('LEFT JOIN "ShopFieldEnrollment"');
  expect(sql).toContain('COUNT(e."storeId") AS total');
  expect(sql).toContain('GROUP BY u."id"');
  expect(sql).not.toMatch(/\b(?:LIMIT|OFFSET)\b/i);
 });
});
