import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role, HttpError: class HttpError extends Error { constructor(public status: number, message: string) { super(message); } } }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { HttpError } from "@/lib/authorize";
import { DEMAND_EXPORT_LIMIT } from "../src/lib/admin-shop-demand";
import { GET } from "../src/app/api/admin/demand-export/route";

const request = (query: string) => new Request(`https://<scrubbed-url-domain>/api/admin/demand-export?$%7Bquery%7D%60);
const shop = { id: "s", name: "محل تجريبي", category: "مندوب", orders: 0n };
beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); mocks.sql.mockResolvedValue([]); });

describe("admin demand CSV", () => {
 it("preserves shop filters and order but exports past page boundaries", async () => {
  mocks.sql.mockResolvedValue(Array.from({ length: 26 }, () => shop));
  const result = await GET(request("kind=shop&agent=a&q=shop&sort=least&page=2"));
  expect(result.status).toBe(200);
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual(["a", "a", "shop", true, DEMAND_EXPORT_LIMIT + 1, 0]);
  expect(result.headers.get("content-disposition")).toBe('attachment; filename="shop-demand.csv"');
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  const lines = (await result.text()).trimEnd().split("\r\n");
  expect(lines).toHaveLength(27);
  expect(lines[26]).toBe('"محل تجريبي","مندوب","0"');
 });
 it("includes category, SKU, quantities and distinct order counts for products", async () => {
  mocks.sql.mockResolvedValue([{ id: "p", name: "=1+1", category: "مشروبات", sku: "SKU-1", unitSize: "كرتون", units: 12n, orders: 4n }]);
  const result = await GET(request("kind=product&category=" + encodeURIComponent("مشروبات")));
  expect(result.status).toBe(200);
  expect(mocks.sql.mock.calls[0].slice(1)).toEqual(["مشروبات", "مشروبات", "", false, DEMAND_EXPORT_LIMIT + 1, 0]);
  expect(await result.text()).toContain('"· =1+1","SKU-1","مشروبات","كرتون","12","4"');
 });
 it.each([401, 403])("blocks unauthorized downloads (%s)", async status => {
  mocks.role.mockRejectedValue(new HttpError(status, "denied"));
  expect((await GET(request("kind=product"))).status).toBe(status);
  expect(mocks.sql).not.toHaveBeenCalled();
 });
 it("returns headers for an empty report and refuses to truncate oversized reports", async () => {
  expect(await (await GET(request("kind=shop"))).text()).toBe('"المحل","المندوب","عدد الطلبات"\r\n');
  mocks.sql.mockResolvedValue(Array.from({ length: DEMAND_EXPORT_LIMIT + 1 }, () => shop));
  const result = await GET(request("kind=shop"));
  expect(result.status).toBe(422);
  expect(result.headers.has("content-disposition")).toBe(false);
 });
});
