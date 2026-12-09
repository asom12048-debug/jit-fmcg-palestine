import { prisma } from "@/lib/prisma";
import { netPrice } from "@/lib/money";

type Settings = { brand: string; headline: string; catalogTitle: string; offersTitle: string };
export type ProductPresentation = { productId: string; displayName: string | null; productType: string | null; offerLabel: string | null; offerEnabled: boolean; description: string | null; imageUrl: string | null };
const defaults: Settings = { brand: "حصاد للأعمال", headline: "توريد الجملة لمتجرك", catalogTitle: "كتالوج الجملة", offersTitle: "عروض الجملة" };
export async function storefrontSettings() { const [row] = await prisma.$queryRaw<Settings[]>`SELECT "brand", "headline", "catalogTitle", "offersTitle" FROM "StorefrontSettings" WHERE "id" = 1`; return row ?? defaults; }
export async function storefrontPresentation(productId: string | null = null) { return prisma.$queryRaw<ProductPresentation[]>`SELECT "productId", "displayName", "productType", "offerLabel", "offerEnabled", "description", "imageUrl" FROM "StorefrontProduct" WHERE (${productId}::text IS NULL OR "productId" = ${productId})`; }
export async function storefrontProducts(productId: string | null = null) {
  const [products, presentation, media] = await Promise.all([prisma.product.findMany({ where: { isActive: true, ...(productId === null ? {} : { id: productId }) }, orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, sku: true, category: true, brand: true, unitSize: true, wholesalePrice: true, discountPercentage: true, cashbackPercentage: true } }), storefrontPresentation(productId), prisma.$queryRaw<{ brand: string; imageUrl: string }[]>`SELECT "brand", "imageUrl" FROM "StorefrontBrandMedia"`]);
  const data = new Map(presentation.map(row => [row.productId, row]));
  const brands = new Map(media.map(row => [row.brand, row.imageUrl]));
  return products.map(p => { const extra = data.get(p.id); return { ...p, name: extra?.displayName ?? p.name, productType: extra?.productType ?? null, offerLabel: extra?.offerLabel ?? null, offerEnabled: extra?.offerEnabled ?? true, description: extra?.description ?? null, imageUrl: extra?.imageUrl ?? null, brandImageUrl: p.brand ? brands.get(p.brand) ?? null : null, wholesalePrice: p.wholesalePrice.toString(), discountPercentage: p.discountPercentage.toString(), cashbackPercentage: p.cashbackPercentage.toString(), netPrice: netPrice(p.wholesalePrice, p.discountPercentage).toString() }; });
}
