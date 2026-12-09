import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { loadMonthlyShopRegistrations } from "../src/lib/monthly-shop-registrations";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); });

describe("monthly shop registrations", () => {
 it("checks admin access before querying", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadMonthlyShopRegistrations()).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("requests chronological Palestinian calendar buckets with zero-filled gaps", async () => {
  const rows = [{ month: "2025-12", registrations: 0n, current: false }, { month: "2026-01", registrations: 2n, current: true }];
  mocks.query.mockResolvedValue(rows);
  expect(await loadMonthlyShopRegistrations()).toEqual(rows);
  const sql = mocks.query.mock.calls[0][0].join("");
  expect(sql).toContain("INTERVAL '11 months'");
  expect(sql).toContain("e.\"createdAt\" AT TIME ZONE 'Asia/Hebron'");
  expect(sql).toContain('e."createdAt" <= NOW()');
  expect(sql).toContain("COALESCE(t.registrations, 0::bigint)");
  expect(sql).toContain("m.month = m.current_month AS current");
  expect(sql).toContain("ORDER BY m.month");
  expect(sql).not.toContain('"activatedAt"');
 });
});
