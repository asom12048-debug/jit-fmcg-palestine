import { requireRole } from "@/lib/authorize";
import { isCatalogGalleryId } from "@/lib/catalog-gallery-path";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { imageResponse, missingImage } from "@/lib/image-response";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
type ImageRow = { bytes: Uint8Array; mime: (typeof CATALOG_IMAGE_TYPES)[number] };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isCatalogGalleryId(id)) return missingImage(request);
  let session;
  try { session = await requireRole(["ADMIN", "RETAILER"]); } catch { return missingImage(request); }
  const admin = session.user.role === "ADMIN";
  const [row] = await prisma.$queryRaw<ImageRow[]>`SELECT g."bytes", g."mime" FROM "CatalogGalleryImage" g JOIN "Product" p ON p."id" = g."productId" WHERE g."id" = ${id}::uuid AND (p."isActive" OR ${admin})`;
  if (!row || !CATALOG_IMAGE_TYPES.includes(row.mime)) return missingImage(request);
  return imageResponse(request, row.bytes, row.mime);
}
