import { prisma } from "@/lib/prisma";
import { catalogImageUrl } from "@/lib/catalog-image-url";
import { publicProductMediaPath } from "@/lib/public-product-path";

type PublicProductRow = { id: string; name: string; brand: string | null; category: string; unitSize: string; description: string | null; imageUrl: string | null; brandImageUrl: string | null; hasCover: boolean; hasLogo: boolean };
export async function publicProduct(id: string) {
  if (!id || id.length > 160) return null;
  const [row] = await prisma.$queryRaw<PublicProductRow[]>`SELECT p."id", COALESCE(s."displayName", p."name") AS "name", p."brand", p."category", p."unitSize", s."description", s."imageUrl", b."imageUrl" AS "brandImageUrl", (s."imageBytes" IS NOT NULL) AS "hasCover", (b."imageBytes" IS NOT NULL) AS "hasLogo" FROM "Product" p LEFT JOIN "StorefrontProduct" s ON s."productId" = p."id" LEFT JOIN "StorefrontBrandMedia" b ON b."brand" = p."brand" WHERE p."id" = ${id} AND p."isActive"`;
  if (!row) return null;
  const gallery = await prisma.$queryRaw<{ id: string }[]>`SELECT g."id"::text AS "id" FROM "CatalogGalleryImage" g JOIN "Product" p ON p."id" = g."productId" WHERE p."id" = ${id} AND p."isActive" ORDER BY g."sortOrder" NULLS LAST, g."slot"`;
  const cover = row.hasCover ? publicProductMediaPath(id, "cover") : catalogImageUrl(row.imageUrl ?? "");
  return { id, name: row.name, brand: row.brand, category: row.category, unitSize: row.unitSize, description: row.description, logo: row.hasLogo ? publicProductMediaPath(id, "brand") : catalogImageUrl(row.brandImageUrl ?? ""), photos: [...(cover ? [cover] : []), ...gallery.map(item => publicProductMediaPath(id, "gallery", item.id))] };
}
