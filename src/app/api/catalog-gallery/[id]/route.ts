import { requireRole } from "@/lib/authorize";
import { isCatalogGalleryId } from "@/lib/catalog-gallery-path";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
type ImageRow = { bytes: Uint8Array; mime: (typeof CATALOG_IMAGE_TYPES)[number] };
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isCatalogGalleryId(id)) return missing();
  let session;
  try { session = await requireRole(["ADMIN", "RETAILER"]); } catch { return missing(); }
  const admin = session.user.role === "ADMIN";
  const [row] = await prisma.$queryRaw<ImageRow[]>`SELECT g."bytes", g."mime" FROM "CatalogGalleryImage" g JOIN "Product" p ON p."id" = g."productId" WHERE g."id" = ${id}::uuid AND (p."isActive" OR ${admin})`;
  if (!row || !CATALOG_IMAGE_TYPES.includes(row.mime)) return missing();
  return new Response(Uint8Array.from(row.bytes), { headers: { "Content-Type": row.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin" } });
}
