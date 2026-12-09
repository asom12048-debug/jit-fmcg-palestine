import { beforeEach, describe, expect, it, vi } from "vitest";
import { testRequest } from "../helpers/test-request";

const mocks = vi.hoisted(() => ({ role: vi.fn(), query: vi.fn(), execute: vi.fn(), product: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/authorize", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.query, $executeRaw: mocks.execute, product: { findFirst: mocks.product } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
import { GET } from "@/app/api/catalog-media/route";
import { saveBrandMerchandising, saveProductMerchandising } from "@/app/(admin)/admin/products/merchandising/actions";

const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0nQAAAAASUVORK5CYII=", "base64"));
const initial = { ok: false, message: "" };
const request = () => testRequest("/api/catalog-media", "kind=product&key=p1");
function productForm() { const form = new FormData(); form.set("mode", "upload"); form.set("id", "p1"); form.set("description", "وصف الصنف"); return form; }

beforeEach(() => {
  vi.resetAllMocks();
  mocks.role.mockResolvedValue({ user: { role: "ADMIN" } });
  mocks.execute.mockResolvedValue(1);
  mocks.product.mockResolvedValue({ id: "p1" });
});

describe("catalog device uploads", () => {
  it("persists bytes and a versioned path and revalidates the retailer catalog", async () => {
    const form = productForm(); form.set("imageFile", new File([png], "item.png", { type: "image/png" }));
    expect((await saveProductMerchandising(initial, form)).ok).toBe(true);
    expect(mocks.role).toHaveBeenCalledWith(["ADMIN"]);
    expect(mocks.execute.mock.calls[0]?.slice(1)).toEqual(["p1", "وصف الصنف", expect.stringMatching(/^\/api\/catalog-media\?kind=product&key=p1&v=/), png, "image/png"]);
    expect(mocks.refresh).toHaveBeenCalledWith("/retailer/catalog");
  });
  it("does not persist a file with a forged MIME type or allow non-admin saves", async () => {
    const form = productForm(); form.set("imageFile", new File([png], "item.jpg", { type: "image/jpeg" }));
    expect((await saveProductMerchandising(initial, form)).ok).toBe(false);
    mocks.role.mockRejectedValue(new Error("denied"));
    await expect(saveProductMerchandising(initial, form)).rejects.toThrow("denied");
    expect(mocks.execute).not.toHaveBeenCalled();
  });
  it("stores brand logos and preserves uploaded images on description-only updates", async () => {
    const form = new FormData(); form.set("brand", "ماركة"); form.set("mode", "upload"); form.set("imageFile", new File([png], "brand.png", { type: "image/png" }));
    expect((await saveBrandMerchandising(initial, form)).ok).toBe(true);
    expect(mocks.execute.mock.calls[0]?.slice(1)).toEqual(["ماركة", expect.stringMatching(/^\/api\/catalog-media\?kind=brand&key=/), png, "image/png"]);
    const edit = productForm(); edit.set("mode", "keep");
    expect((await saveProductMerchandising(initial, edit)).ok).toBe(true);
    expect(mocks.execute.mock.calls[1]?.[0].join("")).not.toMatch(/imageBytes|imageUrl/);
  });
  it("serves image bytes with a fixed type and denies anonymous reads", async () => {
    mocks.role.mockResolvedValue({ user: { role: "RETAILER" } });
    mocks.query.mockResolvedValue([{ imageBytes: png, imageMime: "image/png" }]);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(mocks.query.mock.calls[0]?.slice(1)).toEqual(["p1", false]);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
    mocks.role.mockRejectedValue(new Error("denied"));
    expect((await GET(request())).status).toBe(404);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
