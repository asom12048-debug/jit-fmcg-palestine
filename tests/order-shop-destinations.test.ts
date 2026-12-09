import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ role: vi.fn(), sql: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.sql } }));
import { orderShopDestinations } from "../src/lib/order-shop-destination";

beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({ user: { id: "driver-1" } }); mocks.sql.mockResolvedValue([]); });
describe("saved delivery destinations", () => {
  it("checks the current driver against both assignment models", async () => {
    await orderShopDestinations("DRIVER");
    expect(mocks.role).toHaveBeenCalledWith(["DRIVER"]);
    expect(mocks.sql.mock.calls[0].slice(1)).toEqual([null, null, "driver-1", "driver-1"]);
    expect(mocks.sql.mock.calls[0][0].join("")).toContain('r."driverId"');
    expect(mocks.sql.mock.calls[0][0].join("")).toContain('sh."driverId"');
  });
  it("requires admin before returning cross-driver results", async () => {
    mocks.role.mockRejectedValue(new Error("denied"));
    await expect(orderShopDestinations("ADMIN")).rejects.toThrow("denied");
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.sql).not.toHaveBeenCalled();
  });
});
