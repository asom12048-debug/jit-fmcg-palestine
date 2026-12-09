import { isCatalogGalleryId } from "@/lib/catalog-gallery-path";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { imageResponse, missingImage } from "@/lib/image-response";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
type ImageRow = { bytes: Uint8Array; mime: (typeof CATALOG_IMAGE_TYPES)[number] };

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get("id"), kind = query.get("kind"), photo = query.get("photo");
  if (!id || id.length > 160) return missingImage(request);
  let rows: ImageRow[];
  if (kind === "cover") rows = await prisma.$queryRaw<ImageRow[]>`SELECT s."imageBytes" AS "bytes", s."imageMime" AS "mime" FROM "StorefrontProduct" s JOIN "Product" p ON p."id" = s."productId" WHERE p."id" = ${id} AND p."isActive" AND s."imageBytes" IS NOT NULL`;
  else if (kind === "brand") rows = await prisma.$queryRaw<ImageRow[]>`SELECT m."imageBytes" AS "bytes", m."imageMime" AS "mime" FROM "StorefrontBrandMedia" m JOIN "Product" p ON p."brand" = m."brand" WHERE p."id" = ${id} AND p."isActive" AND m."imageBytes" IS NOT NULL`;
  else if (kind === "gallery" && photo && isCatalogGalleryId(photo)) rows = await prisma.$queryRaw<ImageRow[]>`SELECT g."bytes", g."mime" FROM "CatalogGalleryImage" g JOIN "Product" p ON p."id" = g."productId" WHERE p."id" = ${id} AND p."isActive" AND g."id" = ${photo}::uuid`;
  else return missingImage(request);
  const [row] = rows;
  if (!row || !CATALOG_IMAGE_TYPES.includes(row.mime)) return missingImage(request);
  return imageResponse(request, row.bytes, row.mime, "no-store");
}
