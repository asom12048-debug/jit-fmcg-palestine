"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/authorize";
import { sameGalleryOrder, validGalleryOrder } from "@/lib/catalog-gallery-order";
import { prisma } from "@/lib/prisma";

type Result = { ok: true } | { ok: false; message: string };
export async function saveGalleryOrder(productId: string, previous: string[], ordered: string[]): Promise<Result> {
  await requireRole(["ADMIN"]);
  if (typeof productId !== "string" || !productId || productId.length > 160 || !validGalleryOrder(previous) || !validGalleryOrder(ordered) || ordered.length !== previous.length || !ordered.every(id => previous.includes(id))) return { ok: false, message: "ترتيب الصور غير صالح." };
  try {
    const saved = await prisma.$transaction(async tx => {
      const product = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR UPDATE`;
      if (!product.length) return false;
      const images = await tx.$queryRaw<{ id: string }[]>`SELECT "id"::text AS "id" FROM "CatalogGalleryImage" WHERE "productId" = ${productId} ORDER BY "sortOrder" NULLS LAST, "slot" FOR UPDATE`;
      if (!sameGalleryOrder(images.map(image => image.id), previous)) return false;
      for (const [index, id] of ordered.entries()) {
        const changed = await tx.$executeRaw`UPDATE "CatalogGalleryImage" SET "sortOrder" = ${index + 1}::int WHERE "productId" = ${productId} AND "id" = ${id}::uuid`;
        if (changed !== 1) throw new Error("gallery order changed");
      }
      return true;
    });
    if (!saved) {
      revalidatePath("/admin/products/merchandising");
      return { ok: false, message: "تغيّر المعرض منذ فتحه. راجع الترتيب الحالي وحاول مرة ثانية." };
    }
    revalidatePath("/admin/products/merchandising");
    revalidatePath("/retailer/catalog");
    return { ok: true };
  } catch { return { ok: false, message: "تعذّر حفظ ترتيب الصور. حاول مرة ثانية." }; }
}
