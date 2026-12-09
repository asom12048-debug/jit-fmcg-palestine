import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn(), execute: vi.fn(), transaction: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { saveGalleryOrder } from "@/app/(admin)/admin/products/merchandising/gallery-order-action";

const a = "1d3303bc-6284-44c8-b44e-99a0499db120";
const b = "1d3303bc-6284-44c8-b44e-99a0499db121";
const c = "1d3303bc-6284-44c8-b44e-99a0499db122";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.role.mockResolvedValue({ user: { role: "ADMIN" } });
  mocks.transaction.mockImplementation(fn => fn({ $queryRaw: mocks.query, $executeRaw: mocks.execute }));
  mocks.query.mockResolvedValueOnce([{ id: "p1" }]).mockResolvedValueOnce([{ id: a }, { id: b }]);
  mocks.execute.mockResolvedValue(1);
});
describe("save gallery order", () => {
  it("persists the product-scoped order in one transaction and refreshes the catalog", async () => {
    expect(await saveGalleryOrder("p1", [a,b], [b,a])).toEqual({ ok: true });
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.execute.mock.calls.map(call => call.slice(1))).toEqual([[1,"p1",b],[2,"p1",a]]);
    expect(mocks.refresh).toHaveBeenCalledWith("/retailer/catalog");
  });
  it("rejects a stale order or an order containing a different product's image", async () => {
    expect((await saveGalleryOrder("p1", [a,b], [b,c])).ok).toBe(false);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect((await saveGalleryOrder("p1", [b,a], [a,b])).ok).toBe(false);
    expect(mocks.execute).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalledWith("/retailer/catalog");
  });
  it("checks admin permissions before writing", async () => {
    mocks.role.mockRejectedValue(new Error("denied"));
    await expect(saveGalleryOrder("p1", [a,b], [b,a])).rejects.toThrow("denied");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
