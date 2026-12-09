import { beforeEach, describe, expect, it, vi } from "vitest";
import { testRequest } from "./helpers/test-request";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn(), shift: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number, message: string) { super(message); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql, $transaction: mocks.transaction } }));
import { loadAccountingOverview, loadShiftMovements } from "../src/lib/accounting-workspace";
import { GET } from "../src/app/api/accountant/shift-movements-export/route";
const tx = { $queryRaw: mocks.sql, driverShift: { findUnique: mocks.shift } };
const request = () => testRequest("/api/accountant/shift-movements-export", "shift=s&page=9");
beforeEach(() => {
 vi.resetAllMocks();
 mocks.role.mockResolvedValue({});
 mocks.sql.mockResolvedValue([]);
 mocks.shift.mockResolvedValue({ id: "s" });
 mocks.transaction.mockImplementation((callback: (db: typeof tx) => unknown) => callback(tx));
});
describe("accounting workspace", () => {
 it("checks financial permissions before reading or exporting", async () => {
  const { HttpError } = await import("@/lib/authorize");
  mocks.role.mockRejectedValue(new HttpError(403, "FORBIDDEN"));
  await expect(loadAccountingOverview()).rejects.toThrow("FORBIDDEN");
  expect((await GET(request())).status).toBe(403);
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN", "ACCOUNTANT"]);
  expect(mocks.transaction).not.toHaveBeenCalled();
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("reads movements for exactly one shift and preserves decimal strings in CSV", async () => {
  mocks.sql.mockResolvedValue([{ id: "m", type: "ATM_DEPOSIT", amount: "20.40", createdAt: new Date("2026-01-01T00:00:00Z") }]);
  await loadShiftMovements("s", "2");
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual(["s", 26, 25]);
  const response = await GET(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.sql.mock.calls[1].slice(1)).toEqual(["s", 5001, 0]);
  expect(await response.text()).toContain('"s","m","2026-01-01T00:00:00.000Z","إيداع صرّاف","20.40"');
 });
 it("rejects missing shifts and refuses partial exports", async () => {
  mocks.shift.mockResolvedValueOnce(null);
  expect((await GET(request())).status).toBe(404);
  expect(mocks.sql).not.toHaveBeenCalled();
  mocks.sql.mockResolvedValueOnce(Array(5001).fill({}));
  expect((await GET(request())).status).toBe(422);
 });
});
