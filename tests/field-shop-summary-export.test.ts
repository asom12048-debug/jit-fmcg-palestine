import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number) { super("denied"); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { HttpError } from "@/lib/authorize";
import { GET } from "../src/app/api/field-shops/summary/export/route";
import { fieldShopSummaryCsv } from "../src/lib/field-shop-summary-csv";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); });

describe("field shop summary export", () => {
 it("downloads the full admin summary with one row per agent, including zero totals", async () => {
  mocks.query.mockResolvedValue([{ id: "private-id", name: 'مندوب "أ"', enabled: true, total: 31n, activated: 21n, pending: 10n }, { id: "private-id-2", name: "مندوب ب", enabled: false, total: 0n, activated: 0n, pending: 0n }]);
  const result = await GET();
  expect(result.status).toBe(200);
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query).toHaveBeenCalledTimes(1);
  expect(result.headers.get("content-disposition")).toBe('attachment; filename="field-shop-summary.csv"');
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  const body = await result.text();
  expect(body).toContain('"مندوب ""أ""","31","21","10","مفعّلة"\r\n');
  expect(body).toContain('"مندوب ب","0","0","0","موقوفة"\r\n');
  expect(body).not.toContain("private-id");
 });
 it.each([401, 403])("rejects unauthorized downloads (%s) before loading data", async status => {
  mocks.role.mockRejectedValue(new HttpError(status, "denied"));
  const result = await GET();
  expect(result.status).toBe(status);
  expect(result.headers.has("content-disposition")).toBe(false);
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("keeps a UTF-8 BOM, emits a header for empty exports, and neutralizes formula-like names", () => {
  expect(fieldShopSummaryCsv([])).toBe('\uFEFF"المندوب","إجمالي المحلات","مفعّلة","بانتظار التفعيل","صلاحية المندوب"\r\n');
  expect(fieldShopSummaryCsv([{ id: "a", name: "=1+1", enabled: true, total: 0n, activated: 0n, pending: 0n }])).toContain('"· =1+1"');
 });
});
