import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireRole: vi.fn(), update: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/authorize", () => ({
  requireRole: mocks.requireRole,
  apiError: (error: unknown) => Response.json({ ok: false, error: { code: "TEST_ERROR", message: error instanceof Error ? error.message : "error" }, requestId: "test" }, { status: 500 }),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { update: mocks.update } } }));
import { PATCH } from "@/app/api/admin/products/[id]/pricing/route";

const requestFor = (body: object) => new Request("data:application/json,pricing", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

describe("PATCH /api/admin/products/[id]/pricing", () => {
  beforeEach(() => {
    mocks.requireRole.mockReset();
    mocks.update.mockReset();
    mocks.revalidatePath.mockReset();
    mocks.requireRole.mockResolvedValue({ user: { id: "admin", role: "ADMIN" } });
  });
  it("يتحقق من صلاحية ADMIN ويحدث نسب المنتج", async () => {
    const updatedAt = new Date("2026-01-01T00:00:00.000Z");
    mocks.update.mockResolvedValue({ id: "p1", wholesalePrice: { toString: () => "100" }, discountPercentage: { toString: () => "10" }, cashbackPercentage: { toString: () => "5" }, updatedAt });
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 }), { params: Promise.resolve({ id: "p1" }) });
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { wholesalePrice: 100, discountPercentage: 10, cashbackPercentage: 5 } });
    expect(body.data).toMatchObject({ id: "p1", wholesalePrice: "100", discountPercentage: "10", cashbackPercentage: "5", updatedAt: updatedAt.toISOString() });
    for (const path of ["/retailer", "/retailer/catalog", "/retailer/cart", "/api/products"]) expect(mocks.revalidatePath).toHaveBeenCalledWith(path);
  });
  it("يرفض نسبة خصم أعلى من 100", async () => {
    const response = await PATCH(requestFor({ wholesalePrice: 100, discountPercentage: 101, cashbackPercentage: 5 }), { params: Promise.resolve({ id: "p1" }) });
    expect(response.status).toBe(500);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
