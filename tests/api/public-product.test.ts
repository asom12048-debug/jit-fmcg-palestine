import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: query } }));
import { GET } from "@/app/api/public-product-media/route";
import { publicProduct } from "@/lib/public-product";
import { publicProductMediaPath, publicProductPath } from "@/lib/public-product-path";

const photo = "1d3303bc-6284-44c8-b44e-99a0499db120";
const request = (path: string) => new Request(new URL(path, "https://<scrubbed-url-domain>"));
const sql = (index: number) => query.mock.calls[index]?.[0].join("");
beforeEach(() => query.mockReset());

describe("public product sharing", () => {
  it("encodes the shared link and returns only display fields and ordered media", async () => {
    expect(publicProductPath("p/1?#")).toBe("/products/p%2F1%3F%23");
    query.mockResolvedValueOnce([{ name: "صنف", brand: null, category: "أغذية", unitSize: "علبة", description: "وصف", hasCover: true, wholesalePrice: 10, cashbackPercentage: 5 }]).mockResolvedValueOnce([{ id: photo }]);
    expect(await publicProduct("p1")).toEqual({ id: "p1", name: "صنف", brand: null, category: "أغذية", unitSize: "علبة", description: "وصف", logo: null, photos: [publicProductMediaPath("p1", "cover"), publicProductMediaPath("p1", "gallery", photo)] });
    expect(sql(0)).toContain('p."isActive"');
    expect(sql(0)).not.toMatch(/wholesalePrice|cashbackPercentage/);
    expect(sql(1)).toContain('g."sortOrder"');
  });
  it("does not load gallery data for unavailable products", async () => {
    query.mockResolvedValueOnce([]);
    expect(await publicProduct("hidden")).toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
  });
  it("serves supported media without an account and scopes it to the active product", async () => {
    query.mockResolvedValueOnce([{ bytes: Uint8Array.of(1,2,3), mime: "image/png" }]).mockResolvedValueOnce([]);
    const response = await GET(request(publicProductMediaPath("p1", "gallery", photo)));
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(sql(0)).toContain('p."isActive"');
    expect(query.mock.calls[0]?.slice(1)).toEqual(["p1", photo]);
    expect((await GET(request(publicProductMediaPath("hidden", "cover")))).status).toBe(404);
    expect((await GET(request(publicProductMediaPath("p1", "gallery", "invalid")))).status).toBe(404);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
