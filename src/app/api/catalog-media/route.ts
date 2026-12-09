import { requireRole } from "@/lib/authorize";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
type Media = { imageBytes: Uint8Array; imageMime: (typeof CATALOG_IMAGE_TYPES)[number] };
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind"), key = searchParams.get("key");
  if (!key || (kind !== "product" && kind !== "brand") || key.length > (kind === "product" ? 160 : 100)) return missing();
  let session;
  try { session = await requireRole(["ADMIN", "RETAILER"]); } catch { return missing(); }
  const admin = session.user.role === "ADMIN";
  const [media] = kind === "product"
    ? await prisma.$queryRaw<Media[]>`SELECT s."imageBytes", s."imageMime" FROM "StorefrontProduct" s JOIN "Product" p ON p."id" = s."productId" WHERE p."id" = ${key} AND (p."isActive" OR ${admin}) AND s."imageBytes" IS NOT NULL`
    : await prisma.$queryRaw<Media[]>`SELECT s."imageBytes", s."imageMime" FROM "StorefrontBrandMedia" s WHERE s."brand" = ${key} AND s."imageBytes" IS NOT NULL AND (${admin} OR EXISTS (SELECT 1 FROM "Product" p WHERE p."brand" = s."brand" AND p."isActive"))`;
  if (!media || !CATALOG_IMAGE_TYPES.includes(media.imageMime)) return missing();
  return new Response(Uint8Array.from(media.imageBytes), { headers: { "Content-Type": media.imageMime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin" } });
}
