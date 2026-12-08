import { prisma } from "@/lib/prisma";
import { netPrice } from "@/lib/money";

type Settings = { brand: string; headline: string; catalogTitle: string; offersTitle: string };
export type ProductPresentation = { productId: string; displayName: string | null; productType: string | null; offerLabel: string | null; offerEnabled: boolean };
const defaults: Settings = { brand: "حصاد للأعمال", headline: "توريد الجملة لمتجرك", catalogTitle: "كتالوج الجملة", offersTitle: "عروض الجملة" };
export async function storefrontSettings() { const [row] = await prisma.$queryRaw<Settings[]>`SELECT "brand", "headline", "catalogTitle", "offersTitle" FROM "StorefrontSettings" WHERE "id" = 1`; return row ?? defaults; }
export async function storefrontPresentation() { return prisma.$queryRaw<ProductPresentation[]>`SELECT "productId", "displayName", "productType", "offerLabel", "offerEnabled" FROM "StorefrontProduct"`; }
export async function storefrontProducts() {
  const [products, presentation] = await Promise.all([prisma.product.findMany({ where: { isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, sku: true, category: true, brand: true, unitSize: true, wholesalePrice: true, discountPercentage: true, cashbackPercentage: true } }), storefrontPresentation()]);
  const data = new Map(presentation.map(row => [row.productId, row]));
  return products.map(p => { const extra = data.get(p.id); return { ...p, name: extra?.displayName ?? p.name, productType: extra?.productType ?? null, offerLabel: extra?.offerLabel ?? null, offerEnabled: extra?.offerEnabled ?? true, wholesalePrice: p.wholesalePrice.toString(), discountPercentage: p.discountPercentage.toString(), cashbackPercentage: p.cashbackPercentage.toString(), netPrice: netPrice(p.wholesalePrice, p.discountPercentage).toString() }; });
}
