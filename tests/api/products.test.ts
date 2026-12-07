import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findMany: mocks.findMany } } }));
vi.mock("@/lib/authorize", () => ({
  apiError: (error: unknown) => Response.json({ ok: false, error: { code: "TEST_ERROR", message: error instanceof Error ? error.message : "error" }, requestId: "test" }, { status: 500 }),
}));
import { Prisma } from "@/generated/prisma/client";
import { GET } from "@/app/api/products/route";

const productsRequest = () => new Request(new URL("/api/products", "https://<scrubbed-url-domain>"));

describe("GET /api/products", () => {
  beforeEach(() => mocks.findMany.mockReset());
  it("يعيد الأسعار كنصوص والسعر الصافي المحسوب", async () => {
    mocks.findMany.mockResolvedValue([{ id: "p1", name: "منتج", wholesalePrice: new Prisma.Decimal("100"), discountPercentage: new Prisma.Decimal("3.5"), cashbackPercentage: new Prisma.Decimal("2") }]);
    const response = await GET(productsRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith({ where: { isActive: true }, orderBy: { name: "asc" } });
    expect(body.data[0]).toMatchObject({ wholesalePrice: "100", discountPercentage: "3.5", cashbackPercentage: "2", netPrice: "96.5" });
  });
});
