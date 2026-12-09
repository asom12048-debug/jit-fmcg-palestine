import { requireRole } from "@/lib/authorize";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
const missing = () => new Response(null, { status: 404, headers: {"Cache-Control":"no-store"} });
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
 const { id } = await params;
 if (!id || id.length > 160) return missing();
 try { await requireRole(["ADMIN"]); } catch { return missing(); }
 const [row] = await prisma.$queryRaw<{ photo: Uint8Array; mime: (typeof CATALOG_IMAGE_TYPES)[number] }[]>`SELECT "photo", "mime" FROM "ShopFieldEnrollment" WHERE "storeId" = ${id}`;
 if (!row || !CATALOG_IMAGE_TYPES.includes(row.mime)) return missing();
 return new Response(Uint8Array.from(row.photo), { headers: { "Content-Type": row.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin" } });
}
