import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), agent: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/shop-field-agents", () => ({ currentFieldAgent: mocks.agent }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { GET } from "../src/app/api/field-shops/export/route";
import { csvCell, fieldShopCsv } from "../src/lib/field-shop-csv";
import { SHOP_EXPORT_LIMIT } from "../src/lib/field-shop-dashboard";

const request = (query: string) => {
 const url = new URL("/api/field-shops/export", "https://<scrubbed-url-domain>");
 url.search = query;
 return new Request(url);
};
const shop = { storeId: "s1", shopName: 'محل "الحي"', agentName: "مندوب", city: "مدينة", zone: "حي", address: null, latitude: 31.9, longitude: -35.2, createdAt: new Date("2026-01-01T00:00:00Z"), activatedAt: null };
beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); mocks.query.mockResolvedValue([shop]); });
describe("field shop CSV export", () => {
 it("quotes fields, neutralizes formula-like text and keeps numeric coordinates", () => {
  expect(csvCell('محل, "الحي"')).toBe('"محل, ""الحي"""');
  expect(csvCell('\t＝نص')).toMatch(/^"· /);
  expect(csvCell(-35.2)).toBe('"-35.2"');
  expect(fieldShopCsv([shop], true)).toContain('"المندوب"');
  expect(fieldShopCsv([], false)).toMatch(/^\uFEFF/);
 });
 it("uses the signed-in agent, preserves filters and ignores the page", async () => {
  mocks.agent.mockResolvedValue("own");
  const response = await GET(request("audience=agent&agent=other&status=pending&page=3"));
  expect(mocks.query.mock.calls[0].slice(1)).toEqual(["own", "", "pending", SHOP_EXPORT_LIMIT + 1, 0]);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("content-disposition")).toContain("attachment");
  expect(await response.text()).not.toContain('"المندوب"');
 });
 it("denies agents without a grant before querying rows", async () => {
  mocks.agent.mockResolvedValue(null);
  expect((await GET(request("audience=agent"))).status).toBe(403);
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("uses the admin filter and rejects oversized exports instead of truncating", async () => {
  mocks.query.mockResolvedValue(Array.from({ length: SHOP_EXPORT_LIMIT + 1 }, () => shop));
  const response = await GET(request("audience=admin&agent=a&status=active"));
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query.mock.calls[0].slice(1)).toEqual(["a", "", "active", SHOP_EXPORT_LIMIT + 1, 0]);
  expect(response.status).toBe(422);
  expect(response.headers.has("content-disposition")).toBe(false);
 });
});
