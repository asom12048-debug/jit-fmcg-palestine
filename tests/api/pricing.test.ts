import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), findUnique: vi.fn(), update: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/authorize", () => ({
  requireRole: mocks.requireRole,
  HttpError: class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } },
  apiError: (error: unknown) => Response.json({ ok: false, error: { code: error instanceof Error ? error.message : "TEST_ERROR" }, requestId: "test" }, { status: 500 }),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findUnique: mocks.findUnique, update: mocks.update } } }));
import { PATCH } from "@/app/api/admin/products/[id]/pricing/route";

const productId = "ck1234567890123456789012";
const decimal = (value: string) => ({ toString: () => value });
const requestFor = (body: object, contentType = "application/json") => new Request("https://<scrubbed-url-domain>/api/admin/products/pricing", { method: "PATCH", headers: { "content-type": contentType }, body: JSON.stringify(body) });

describe("PATCH /api/admin/products/[id]/pricing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireRole.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
    mocks.findUnique.mockResolvedValue({ id: productId, wholesalePrice: decimal("90"), discountPercentage: decimal("8"), cashbackPercentage: decimal("4") });
  });

  it("يتحقق من صلاحية ADMIN ويحدث نسب المنتج بحقول محددة", async () => {
    const updatedAt = new Date("2026-01-01T00:00:00.000Z");
    mocks.update.mockResolvedValue({ id: productId, wholesalePrice: decimal("100"), discountPercentage: decimal("10"), cashbackPercentage: decimal("5"), updatedAt });
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 }), { params: Promise.resolve({ id: productId }) });
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { id: productId }, select: { id: true, wholesalePrice: true, discountPercentage: true, cashbackPercentage: true } });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: productId },
      data: { wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 },
      select: { id: true, wholesalePrice: true, discountPercentage: true, cashbackPercentage: true, updatedAt: true },
    });
    expect(body.data).toMatchObject({ id: productId, wholesalePrice: "100", discountPercentage: "10", cashbackPercentage: "5", updatedAt: updatedAt.toISOString() });
    for (const path of ["/admin/products", "/admin/products/merchandising", "/retailer", "/retailer/catalog", "/retailer/cart", "/api/products"]) expect(mocks.revalidatePath).toHaveBeenCalledWith(path);
  });

  it("يرفض نسبة خصم أعلى من 100 قبل قراءة المنتج أو تحديثه", async () => {
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 101, cashbackPercentage: 5 }), { params: Promise.resolve({ id: productId }) });
    expect(response.status).toBe(500);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("يرفض نوع محتوى غير JSON قبل الوصول إلى قاعدة البيانات", async () => {
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 }, "text/plain"), { params: Promise.resolve({ id: productId }) });
    expect(response.status).toBe(500);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("يرفض معرف منتج غير صالح قبل الوصول إلى Prisma", async () => {
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 }), { params: Promise.resolve({ id: "p1" }) });
    expect(response.status).toBe(500);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
