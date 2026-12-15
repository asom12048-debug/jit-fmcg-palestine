import { afterEach, describe, expect, it, vi } from "vitest";
import { publicProductJsonLd, publicProductMetadata, publicSiteOrigin } from "../src/lib/public-product-seo";
const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findMany: list } } }));
import sitemap from "../src/app/sitemap";

const origin = new URL("https:catalog.example.test");
const host = origin.origin;
const item = { id: "p/1", name: "عصير برتقال", description: "  وصف\nالصنف  ", category: "مشروبات", unitSize: "12 علبة", brand: "حصاد", photos: ["/api/public-product-media?id=p1&kind=cover"] };
afterEach(() => { vi.unstubAllEnvs(); list.mockReset(); });

describe("public product SEO", () => {
  it("provides product title, normalized description, canonical and sharing image", () => {
    expect(publicProductMetadata(item, origin)).toMatchObject({ title: { absolute: "عصير برتقال | زوّادة | Zawada" }, description: "وصف الصنف", alternates: { canonical: host + "/products/p%2F1" }, robots: { index: true, follow: true }, openGraph: { images: [{ url: host + item.photos[0], alt: item.name }] } });
    expect(publicProductMetadata({ ...item, description: " " }).description).toContain(item.unitSize);
  });
  it("keeps absent products and unconfigured deployments out of indexing", () => {
    expect(publicSiteOrigin(host + "/path")).toBeUndefined();
    expect(publicSiteOrigin(host.replace("https", "http"))).toBeUndefined();
    expect(publicProductMetadata(null, origin).robots).toEqual({ index: false, follow: false });
    expect(publicProductMetadata(item).robots).toEqual({ index: false, follow: false });
  });
  it("escapes script delimiters and never emits an offer or a private price", () => {
    const text = publicProductJsonLd({ ...item, description: "</script><script>test</script>" }, origin);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toMatchObject({ "@type": "Product", name: item.name, description: "</script><script>test</script>" });
    expect(JSON.parse(text)).not.toHaveProperty("offers");
  });
  it("lists only published product routes on the configured origin", async () => {
    vi.stubEnv("PUBLIC_SITE_URL", "");
    expect(await sitemap()).toEqual([]);
    expect(list).not.toHaveBeenCalled();
    vi.stubEnv("PUBLIC_SITE_URL", host);
    list.mockResolvedValue([{ id: "p/1" }]);
    expect(await sitemap()).toEqual([{ url: host + "/products/p%2F1" }]);
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true }, select: { id: true } }));
  });
});
