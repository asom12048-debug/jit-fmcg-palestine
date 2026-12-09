import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), agent: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/shop-field-agents", () => ({ currentFieldAgent: mocks.agent }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query } }));
import { loadFieldShopDashboard, shopFilters, SHOP_PAGE_SIZE } from "../src/lib/field-shop-dashboard";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({}); mocks.query.mockResolvedValue([]); });
describe("field shop dashboard access and filters", () => {
 it("does not query any shop data without the active field grant", async () => {
  mocks.agent.mockResolvedValue(null);
  expect(await loadFieldShopDashboard("agent", { agent: "other" })).toBeNull();
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("overrides the requested agent with the signed-in agent", async () => {
  mocks.agent.mockResolvedValue("own");
  const result = await loadFieldShopDashboard("agent", { agent: "other", q: " محل ", page: "2", status: "pending" });
  expect(result?.filters.agent).toBe("");
  expect(mocks.query.mock.calls[0].slice(1)).toEqual(["own", "محل", "pending", SHOP_PAGE_SIZE + 1, SHOP_PAGE_SIZE]);
  expect(mocks.query.mock.calls[0][0].join("")).toContain('e."agentId" = f.agent');
 });
 it("gates the selector and dashboard rows behind admin authorization", async () => {
  mocks.role.mockRejectedValue(new Error("denied"));
  await expect(loadFieldShopDashboard("admin", {})).rejects.toThrow("denied");
  expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
  expect(mocks.query).not.toHaveBeenCalled();
 });
 it("filters admin rows and bounds each page", async () => {
  mocks.query.mockResolvedValueOnce([{ id: "a", name: "Agent", enabled: true }]).mockResolvedValueOnce(Array.from({ length: SHOP_PAGE_SIZE + 1 }, (_, i) => ({ storeId: `s${i}` })));
  const result = await loadFieldShopDashboard("admin", { agent: "a", status: "active" });
  expect(mocks.query.mock.calls[1].slice(1)).toEqual(["a", "", "active", SHOP_PAGE_SIZE + 1, 0]);
  expect(result?.shops).toHaveLength(SHOP_PAGE_SIZE);
  expect(result?.hasNext).toBe(true);
  expect(shopFilters({ page: "-1", agent: ["x", "y"], status: "other" })).toMatchObject({ page: 1, agent: "", status: "" });
 });
});
