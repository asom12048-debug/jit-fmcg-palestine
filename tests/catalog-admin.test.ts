import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: vi.fn(), updateMany: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { updateMany: mocks.updateMany } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { updateCatalogProduct } from "@/app/(admin)/admin/products/catalog-actions";

function form(name = " عصير مانجو ") {
  const data = new FormData();
  for (const [key, value] of Object.entries({ id: "product-1", name, category: "المشروبات", brand: "قطاف", unitSize: "12 × 250 مل", active: "no" })) data.set(key, value);
  return data;
}

describe("catalog admin update", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({ user: { role: "ADMIN" } }); mocks.updateMany.mockResolvedValue({ count: 1 }); });
  it("persists the shared fields and refreshes the storefront", async () => {
    expect(await updateCatalogProduct("", form())).toBe("تم حفظ بيانات الصنف.");
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.updateMany).toHaveBeenCalledWith({ where: { id: "product-1", OR: [{ orderItems: { none: {} } }, { name: "عصير مانجو", unitSize: "12 × 250 مل" }] }, data: { name: "عصير مانجو", category: "المشروبات", brand: "قطاف", unitSize: "12 × 250 مل", isActive: false } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/retailer");
    expect(mocks.revalidate).toHaveBeenCalledWith("/api/products");
  });
  it("rejects users without the admin role", async () => { mocks.role.mockRejectedValue(new Error("Forbidden")); await updateCatalogProduct("", form()); expect(mocks.updateMany).not.toHaveBeenCalled(); });
  it("rejects blank names", async () => { await updateCatalogProduct("", form("  ")); expect(mocks.updateMany).not.toHaveBeenCalled(); });
  it("does not report success or refresh when a protected change matches no product", async () => { mocks.updateMany.mockResolvedValue({ count: 0 }); expect(await updateCatalogProduct("", form())).toContain("طلبات سابقة"); expect(mocks.revalidate).not.toHaveBeenCalled(); });
});
