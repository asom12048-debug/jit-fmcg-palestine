import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { loadAccountingAudit } from "../src/lib/accounting-audit";

beforeEach(() => { vi.resetAllMocks(); mocks.sql.mockResolvedValue([]); });
describe("accounting audit reads", () => {
 it("authorizes before querying", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadAccountingAudit({})).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN", "ACCOUNTANT"]);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("uses session scope, not a user-provided actor, for accountant reads", async () => {
  mocks.role.mockResolvedValue({ user: { id: "self", role: "ACCOUNTANT" } });
  await loadAccountingAudit({ actorId: "other", action: "SHIFT_SETTLED", q: " ref ", page: "2" });
  expect(mocks.sql.mock.calls[0][0].join("")).toContain('a."actorRole" = \'ACCOUNTANT\'');
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual([false, "self", "SHIFT_SETTLED", "SHIFT_SETTLED", "ref", 25]);
 });
 it("allows admin review and returns a bounded page", async () => {
  mocks.role.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
  mocks.sql.mockResolvedValue(Array(26).fill({ action: "RECEIVABLE_PAYMENT" }));
  const report = await loadAccountingAudit({});
  expect(mocks.sql.mock.calls[0][1]).toBe(true);
  expect(report.rows).toHaveLength(25);
  expect(report.hasNext).toBe(true);
 });
});
