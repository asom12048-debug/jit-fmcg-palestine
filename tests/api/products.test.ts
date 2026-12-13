import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), queryRaw: vi.fn(), requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findMany: mocks.findMany }, $queryRaw: mocks.queryRaw } }));
vi.mock("@/lib/authorize", () => ({
  requireRole: mocks.requireRole,
  apiError: (error: unknown) => Response.json({ ok: false, error: { code: "TEST_ERROR", message: error instanceof Error ? error.message : "error" }, requestId: "test" }, { status: 500 }),
}));
import { Prisma } from "@/generated/prisma/client";
import { GET } from "@/app/api/products/route";

const productsRequest = () => new Request("data:text/plain,products");
const productSelect = {
  id: true,
  name: true,
  category: true,
  brand: true,
  sku: true,
  unitSize: true,
  wholesalePrice: true,
  discountPercentage: true,
  cashbackPercentage: true,
};

describe("GET /api/products", () => {
  beforeEach(() => {
    mocks.requireRole.mockReset().mockResolvedValue({ user: { id: "retailer", role: "RETAILER" } });
    mocks.findMany.mockReset().mockResolvedValue([{ id: "p1", name: "منتج", category: "مواد غذائية", brand: null, sku: "SKU-1", unitSize: "1 قطعة", wholesalePrice: new Prisma.Decimal("100"), discountPercentage: new Prisma.Decimal("3.5"), cashbackPercentage: new Prisma.Decimal("2") }]);
    mocks.queryRaw.mockReset().mockResolvedValue([]);
  });

  it("يتطلب حساب تاجر ويعيد فقط حقول الكتالوج الصريحة", async () => {
    const response = await GET(productsRequest());
    const body = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith(["RETAILER"]);
    expect(mocks.findMany).toHaveBeenCalledWith({ where: { isActive: true }, orderBy: { name: "asc" }, select: productSelect });
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    expect(body.data[0]).toMatchObject({ name: "منتج", productType: null, wholesalePrice: "100", discountPercentage: "3.5", cashbackPercentage: "2", netPrice: "96.5" });
    expect(body.data[0]).not.toHaveProperty("supplierId");
    expect(body.data[0]).not.toHaveProperty("barcode");
    expect(body.data[0]).not.toHaveProperty("createdAt");
    expect(body.data[0]).not.toHaveProperty("updatedAt");
  });

  it("يطبق اسم العرض والنوع للصنف المطابق دون تغيير السعر", async () => {
    mocks.queryRaw.mockResolvedValue([{ productId: "other", displayName: "منتج آخر", productType: "آخر" }, { productId: "p1", displayName: "عصير برتقال", productType: "عصائر", offerLabel: null, offerEnabled: true }]);
    const response = await GET(productsRequest());
    const body = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ id: "p1", name: "عصير برتقال", productType: "عصائر", netPrice: "96.5" });
  });

  it("يعيد خطأ واضحًا عند تعذر قراءة إعدادات العرض", async () => {
    mocks.queryRaw.mockRejectedValue(new Error("presentation query failed"));
    const response = await GET(productsRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "TEST_ERROR", message: "presentation query failed" } });
  });
});
