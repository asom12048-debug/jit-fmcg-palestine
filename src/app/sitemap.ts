import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { publicProductPath } from "@/lib/public-product-path";
import { publicSiteOrigin } from "@/lib/public-product-seo";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = publicSiteOrigin(process.env.PUBLIC_SITE_URL);
  if (!origin) return [];
  const products = await prisma.product.findMany({ where: { isActive: true }, select: { id: true }, orderBy: { id: "asc" }, take: 50_000 });
  return products.map(({ id }) => ({ url: new URL(publicProductPath(id), origin).href }));
}
