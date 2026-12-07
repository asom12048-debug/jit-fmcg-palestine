import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/authorize", () => ({
  requireRole: mocks.requireRole,
  apiError(error: unknown) {
    const status = error instanceof Error && error.name === "ZodError" ? 400 : 500;
    return Response.json({ error: error instanceof Error ? error.message : "ERROR" }, { status });
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { product: { update: mocks.update } },
}));

import { PATCH } from "@/app/api/admin/products/[id]/pricing/route";

describe("PATCH /api/admin/products/[id]/pricing", () => {
  beforeEach(() => {
    mocks.requireRole.mockReset();
    mocks.update.mockReset();
    mocks.requireRole.mockResolvedValue({ user: { role: "ADMIN" } });
  });

  it("يتحقق من صلاحية ADMIN ويحدث نسب المنتج", async () => {
    mocks.update.mockResolvedValue({ id: "p1" });
    const request = new Request("http://localhost/api/admin/products/p1/pricing", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        wholesalePrice: 120,
        discountPercentage: 3.5,
        cashbackPercentage: 2,
      }),
    });

    const response = await PATCH(request, { params: Promise.resolve({ id: "p1" }) });

    expect(response.status).toBe(200);
    expect(mocks.requireRole).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: {
        wholesalePrice: 120,
        discountPercentage: 3.5,
        cashbackPercentage: 2,
      },
    });
  });

  it("يرفض نسبة خصم أعلى من 100", async () => {
    const request = new Request("http://localhost/api/admin/products/p1/pricing", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        wholesalePrice: 120,
        discountPercentage: 101,
        cashbackPercentage: 2,
      }),
    });

    const response = await PATCH(request, { params: Promise.resolve({ id: "p1" }) });
    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
