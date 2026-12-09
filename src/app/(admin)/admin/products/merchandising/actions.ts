"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authorize";
import { catalogImageUrl } from "@/lib/catalog-image-url";
import { prisma } from "@/lib/prisma";

const image = z.string().trim().max(2048);
const productFields = z.object({ id: z.string().min(1).max(160), description: z.string().trim().max(1000), imageUrl: image });
const brandFields = z.object({ brand: z.string().min(1).max(100), imageUrl: image });
function refresh() {
  for (const path of ["/admin/products/merchandising", "/retailer", "/retailer/catalog"]) revalidatePath(path);
}

export async function saveProductMerchandising(_state: string, form: FormData): Promise<string> {
  await requireRole(["ADMIN"]);
  const parsed = productFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "تحقق من طول الوصف ورابط الصورة.";
  const { id, description, imageUrl } = parsed.data;
  const url = imageUrl ? catalogImageUrl(imageUrl) : null;
  if (imageUrl && !url) return "أدخل رابط HTTPS مباشرًا للصورة من دون بيانات دخول.";
  try {
    await prisma.$executeRaw`INSERT INTO "StorefrontProduct" ("productId", "description", "imageUrl") VALUES (${id}, ${description || null}, ${url}) ON CONFLICT ("productId") DO UPDATE SET "description" = EXCLUDED."description", "imageUrl" = EXCLUDED."imageUrl"`;
  } catch { return "تعذر الحفظ. تحقق من أن الصنف ما زال موجودًا."; }
  refresh();
  return "تم حفظ وصف الصنف وصورته.";
}

export async function saveBrandMerchandising(_state: string, form: FormData): Promise<string> {
  await requireRole(["ADMIN"]);
  const parsed = brandFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "تحقق من اسم الماركة والرابط.";
  const { brand, imageUrl } = parsed.data;
  const url = imageUrl ? catalogImageUrl(imageUrl) : null;
  if (imageUrl && !url) return "أدخل رابط HTTPS مباشرًا للصورة من دون بيانات دخول.";
  try {
    if (!(await prisma.product.findFirst({ where: { brand }, select: { id: true } }))) return "اختر ماركة مرتبطة بصنف موجود.";
    if (url) await prisma.$executeRaw`INSERT INTO "StorefrontBrandMedia" ("brand", "imageUrl") VALUES (${brand}, ${url}) ON CONFLICT ("brand") DO UPDATE SET "imageUrl" = EXCLUDED."imageUrl"`;
    else await prisma.$executeRaw`DELETE FROM "StorefrontBrandMedia" WHERE "brand" = ${brand}`;
  } catch { return "تعذر حفظ صورة الماركة."; }
  refresh();
  return "تم حفظ إعداد صورة الماركة.";
}
