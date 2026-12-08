import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ role: vi.fn(), update: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { update: mocks.update } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { updateCatalogProduct } from "@/app/(admin)/admin/products/catalog-actions";

function form(name = " عصير مانجو ") {
  const data = new FormData();
  for (const [key, value] of Object.entries({ id: "product-1", name, category: "المشروبات", brand: "قطاف", unitSize: "12 × 250 مل", active: "no" })) data.set(key, value);
  return data;
}

describe("catalog admin update", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.role.mockResolvedValue({ user: { role: "ADMIN" } }); });
  it("persists the shared product fields and refreshes the storefront", async () => {
    expect(await updateCatalogProduct("", form())).toBe("تم حفظ بيانات الصنف.");
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "product-1" }, data: { name: "عصير مانجو", category: "المشروبات", brand: "قطاف", unitSize: "12 × 250 مل", isActive: false } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/retailer");
    expect(mocks.revalidate).toHaveBeenCalledWith("/api/products");
  });
  it("rejects access when authorization fails", async () => {
    mocks.role.mockRejectedValue(new Error("Forbidden"));
    await updateCatalogProduct("", form());
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("does not persist a blank name", async () => {
    await updateCatalogProduct("", form("  "));
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
