import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { accountingAuditCsv, loadAccountingAudit } from "../src/lib/accounting-audit";

describe("audit balance alerts", () => {
 it("computes alert reasons and the total over the scoped result before pagination", async () => {
  mocks.role.mockResolvedValue({ user: { id: "self", role: "ACCOUNTANT" } });
  mocks.sql.mockResolvedValue([{ alertReason: null, alertCount: 2n }]);
  const report = await loadAccountingAudit({});
  const sql = mocks.sql.mock.calls[0][0].join("");
  expect(sql).toContain('COUNT(flags.reason) OVER ()');
  expect(sql).toContain('a."beforeAmount" < 0 OR a."afterAmount" < 0');
  expect(sql).toContain('a."beforeAmount" - a."afterAmount" <> a."amount"');
  expect(sql).toContain(`a."action" = 'RECEIVABLE_PAYMENT' AND a."amount" <= 0`);
  expect(sql).toContain(`a."action" = 'SHIFT_SETTLED' AND a."afterAmount" <> 0`);
  expect(mocks.sql.mock.calls[0].slice(1, 3)).toEqual([false, "self"]);
  expect(report.alertCount).toBe(2n);
 });
 it("exports a human-readable reason without changing signed money fields", () => {
  const row = { action: "SHIFT_SETTLED", movementId: "m", resourceId: "s", actor: "accountant", actorRole: "ACCOUNTANT", amount: "20.00", beforeAmount: "30.00", afterAmount: "10.00", changeAmount: "-20.00", reference: null, createdAt: new Date("2026-01-01T00:00:00Z"), alertReason: "SHIFT_NOT_ZERO", alertCount: 1n } as const;
  const csv = accountingAuditCsv([row, { ...row, alertReason: null }]);
  expect(csv).toContain('"-20.00","رصيد الوردية بعد التسوية ليس صفرًا"');
  expect(csv).toContain('"-20.00",""\r\n');
 });
});
