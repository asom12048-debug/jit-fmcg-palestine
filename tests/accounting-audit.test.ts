import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number, message: string, public details?: unknown) { super(message); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { HttpError } from "@/lib/authorize";
import { loadAccountingAudit } from "../src/lib/accounting-audit";
import { GET } from "../src/app/api/accountant/audit-export/route";
const request = (query = "") => {
 const url = new URL("/api/accountant/audit-export", "https://<scrubbed-url-domain>");
 url.search = query;
 return new Request(url);
};

beforeEach(() => { vi.resetAllMocks(); mocks.sql.mockResolvedValue([]); });
describe("accounting audit reads and exports", () => {
 it("authorizes before querying", async () => {
  mocks.role.mockRejectedValue(new HttpError(403, "denied"));
  await expect(loadAccountingAudit({})).rejects.toThrow("denied");
  expect((await GET(request())).status).toBe(403);
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN", "ACCOUNTANT"]);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("uses session scope and includes the full final UTC day", async () => {
  mocks.role.mockResolvedValue({ user: { id: "self", role: "ACCOUNTANT" } });
  await loadAccountingAudit({ actorId: "other", action: "SHIFT_SETTLED", q: " ref ", page: "2", from: "2028-02-28", to: "2028-02-29" });
  const sql = mocks.sql.mock.calls[0][0].join("");
  expect(sql).toContain('a."actorRole" = \'ACCOUNTANT\'');
  expect(sql).toContain('(a."afterAmount" - a."beforeAmount")');
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual([false, "self", "SHIFT_SETTLED", "SHIFT_SETTLED", "ref", "2028-02-28T00:00:00.000Z", "2028-02-28T00:00:00.000Z", "2028-03-01T00:00:00.000Z", "2028-03-01T00:00:00.000Z", 26, 25]);
 });
 it("allows admin review and returns a bounded page", async () => {
  mocks.role.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
  mocks.sql.mockResolvedValue(Array(26).fill({ action: "RECEIVABLE_PAYMENT" }));
  const report = await loadAccountingAudit({});
  expect(mocks.sql.mock.calls[0][1]).toBe(true);
  expect(report.rows).toHaveLength(25);
  expect(report.hasNext).toBe(true);
 });
 it("rejects invalid, reversed and duplicate date bounds before querying", async () => {
  mocks.role.mockResolvedValue({ user: { id: "self", role: "ACCOUNTANT" } });
  for (const query of ["from=2026-02-30", "from=2026-03-01&to=2026-02-28", "from=2026-01-01&from=2026-02-01"]) expect((await GET(request(query))).status).toBe(400);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("exports all matching pages with signed decimal changes and safe receipt text", async () => {
  mocks.role.mockResolvedValue({ user: { id: "self", role: "ACCOUNTANT" } });
  mocks.sql.mockResolvedValue(Array(26).fill({ action: "RECEIVABLE_PAYMENT", movementId: "m", resourceId: "o", actor: "محاسب", actorRole: "ACCOUNTANT", amount: "20.25", beforeAmount: "100.50", afterAmount: "80.25", changeAmount: "-20.25", reference: "=1+1", createdAt: new Date("2026-01-01T12:00:00Z") }));
  const response = await GET(request("action=RECEIVABLE_PAYMENT&q=ref&to=2026-01-01&page=9&actorId=other"));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-disposition")).toContain("accounting-audit.csv");
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual([false, "self", "RECEIVABLE_PAYMENT", "RECEIVABLE_PAYMENT", "ref", null, null, "2026-01-02T00:00:00.000Z", "2026-01-02T00:00:00.000Z", 5001, 0]);
  const lines = (await response.text()).trimEnd().split("\r\n");
  expect(lines).toHaveLength(27);
  expect(lines[26]).toContain('"· =1+1"');
  expect(lines[26]).toContain('"20.25","100.50","80.25","-20.25"');
 });
 it("does not silently truncate large exports", async () => {
  mocks.role.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
  mocks.sql.mockResolvedValue(Array(5001).fill({}));
  const response = await GET(request());
  expect(response.status).toBe(422);
  expect(response.headers.has("content-disposition")).toBe(false);
 });
});
