import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn(), products: vi.fn(), orders: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql, product: { findMany: mocks.products }, order: { findMany: mocks.orders, count: mocks.count } } }));
import { loadAdminShopProfile, loadProductDemand, loadShopDemand } from "../src/lib/admin-shop-demand";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); mocks.sql.mockResolvedValue([]); mocks.products.mockResolvedValue([]); });
describe("admin shop and product reports", () => {
 it("authorizes all three reads before querying data", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadAdminShopProfile("shop", 1)).rejects.toThrow("denied");
  await expect(loadShopDemand({})).rejects.toThrow("denied");
  await expect(loadProductDemand({})).rejects.toThrow("denied");
  expect(mocks.sql).not.toHaveBeenCalled();
  expect(mocks.products).not.toHaveBeenCalled();
 });
 it("only loads orders belonging to an enrolled shop", async () => {
  expect(await loadAdminShopProfile("unknown", 1)).toBeNull();
  expect(mocks.orders).not.toHaveBeenCalled();
  mocks.sql.mockResolvedValueOnce([{ name: "محل تجريبي" }]);
  mocks.orders.mockResolvedValue([]);
  mocks.count.mockResolvedValue(0);
  await loadAdminShopProfile("shop", 2);
  expect(mocks.orders).toHaveBeenCalledWith(expect.objectContaining({ where: { retailerId: "shop" }, skip: 25 }));
 });
 it("sorts the full result set and keeps zero-order rows in demand reports", async () => {
  await loadShopDemand({ agent: "a", sort: "least" });
  expect(mocks.sql.mock.calls[1][0].join("")).toContain('LEFT JOIN "Order"');
  expect(mocks.sql.mock.calls[1].slice(1)).toEqual(["a", "a", "", true, 26, 0]);
  await loadProductDemand({ category: "مشروبات", sort: "most" });
  expect(mocks.sql.mock.calls[2][0].join("")).toContain('COALESCE(SUM');
  expect(mocks.sql.mock.calls[2].slice(1)).toEqual(["مشروبات", "مشروبات", "", false, 26, 0]);
 });
});
