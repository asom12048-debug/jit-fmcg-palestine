import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number) { super("denied"); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { HttpError } from "@/lib/authorize";
import { GET } from "../src/app/api/field-shops/summary/export/route";
import { fieldShopSummaryCsv } from "../src/lib/field-shop-summary-csv";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); });

describe("field shop summary export", () => {
 it("downloads the full admin summary with exact sales amounts and zero totals", async () => {
  mocks.query.mockResolvedValue([{ id: "private-id", name: 'مندوب "أ"', enabled: true, total: 31n, activated: 21n, pending: 10n, totalSales: "1298.40" }, { id: "private-id-2", name: "مندوب ب", enabled: false, total: 0n, activated: 0n, pending: 0n, totalSales: "0.00" }]);
  const result = await GET();
  expect(result.status).toBe(200);
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query).toHaveBeenCalledTimes(1);
  const sql = mocks.query.mock.calls[0][0].join("");
  expect(sql).toContain('LEFT JOIN LATERAL');
  expect(sql).toContain('o."retailerId" = e."storeId"');
  expect(sql).toContain(`o."status" IN ('DELIVERED_PAID', 'DELIVERED_CREDIT')`);
  expect(sql).toContain('COALESCE(SUM(sales.amount), 0.00)::text');
  expect(result.headers.get("content-disposition")).toBe('attachment; filename="field-shop-summary.csv"');
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  const body = await result.text();
  expect(body).toContain('"مندوب ""أ""","31","21","10","مفعّلة","1298.40"\r\n');
  expect(body).toContain('"مندوب ب","0","0","0","موقوفة","0.00"\r\n');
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
  expect(fieldShopSummaryCsv([])).toBe('\uFEFF"المندوب","إجمالي المحلات","مفعّلة","بانتظار التفعيل","صلاحية المندوب","إجمالي المبيعات (شيكل)"\r\n');
  expect(fieldShopSummaryCsv([{ id: "a", name: "=1+1", enabled: true, total: 0n, activated: 0n, pending: 0n, totalSales: "0.00" }])).toContain('"· =1+1"');
 });
});
