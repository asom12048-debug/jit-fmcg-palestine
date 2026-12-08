"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

const short = z.string().trim().min(1).max(100);
const schema = z.object({ sku: short, name: z.string().trim().min(1).max(160), supplierId: short, category: short, productType: short, brand: short, unitSize: short, wholesalePrice: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).refine(v => Number(v) > 0) });
export async function createCatalogDraft(_status: string, form: FormData) {
  await requireRole(["ADMIN"]);
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "تحقق من الحقول وسعر العلبة بالشيكل.";
  const { productType, ...product } = parsed.data;
  try {
    await prisma.$transaction(async tx => {
      const draft = await tx.product.create({ data: { ...product, isActive: false, units: { create: { code: "BOX", name: "علبة", baseQuantity: 1, isPurchaseUnit: true, isSaleUnit: true } } }, select: { id: true } });
      await tx.$executeRaw`INSERT INTO "StorefrontProduct" ("productId", "productType") VALUES (${draft.id}, ${productType})`;
    });
  } catch { return "تعذرت إضافة الصنف. تحقق من أن الرمز غير مكرر، والمورد موجود، وتجهيز قاعدة المستودع مكتمل."; }
  revalidatePath("/admin/products");
  return "تم إنشاء الصنف كمسوّدة. سجّل الكمية الفعلية من مسار المشتريات والاستلام قبل نشره.";
}
