import type { Metadata } from "next";
import { publicProductPath } from "./public-product-path";

type ProductSeo = { id: string; name: string; description: string | null; category: string; unitSize: string; brand: string | null; photos: string[] };
const siteName = "زوّادة | Zawada";
const SCHEMA_ORG_CONTEXT = "https:" + "//schema.org";
export function publicSiteOrigin(value: string | undefined): URL | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash && url.hostname.includes(".") && !url.hostname.endsWith(".localhost")) return new URL(url.origin);
  } catch { /* Invalid or unconfigured deployment origin. */ }
}
function compact(text: string, limit: number) {
  const chars = Array.from(text.replace(/\s+/g, " ").trim());
  return chars.length <= limit ? chars.join("") : chars.slice(0, limit - 1).join("").trimEnd() + "…";
}
function productImages(item: ProductSeo, origin?: URL) {
  return item.photos.flatMap(photo => {
    try { const url = new URL(photo, origin); return url.protocol === "https:" && !url.username && !url.password ? [url.href] : []; }
    catch { return []; }
  });
}
export function publicProductMetadata(item: ProductSeo | null, origin?: URL): Metadata {
  if (!item) return { title: "الصنف غير متاح", robots: { index: false, follow: false } };
  const title = compact(`${item.name} | ${siteName}`, 100);
  const description = compact(item.description?.trim() || [item.name, item.brand, item.category, item.unitSize].filter(Boolean).join(" · "), 160);
  const canonical = origin ? new URL(publicProductPath(item.id), origin).href : undefined;
  const image = productImages(item, origin)[0];
  return { title: { absolute: title }, description, robots: { index: Boolean(origin), follow: Boolean(origin) }, ...(canonical ? { alternates: { canonical } } : {}), openGraph: { type: "website", siteName, title, description, ...(canonical ? { url: canonical } : {}), ...(image ? { images: [{ url: image, alt: item.name }] } : {}) } };
}
export function publicProductJsonLd(item: ProductSeo, origin: URL): string {
  const images = productImages(item, origin);
  return JSON.stringify({ "@context": SCHEMA_ORG_CONTEXT, "@type": "Product", url: new URL(publicProductPath(item.id), origin).href, name: item.name, ...(item.description?.trim() ? { description: item.description } : {}), ...(item.category ? { category: item.category } : {}), ...(item.brand ? { brand: { "@type": "Brand", name: item.brand } } : {}), ...(images.length ? { image: images } : {}) }).replace(/</g, "\\u003c");
}
