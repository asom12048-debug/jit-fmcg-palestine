"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

const title = z.string().trim().min(1).max(160);
const optional = z.string().trim().max(160);
function refresh() { for (const path of ["/admin/products", "/retailer", "/retailer/catalog", "/api/products"]) revalidatePath(path); }
export async function saveStorefront(_state: string, form: FormData) {
  await requireRole(["ADMIN"]);
  const parsed = z.object({ brand: title, headline: title, catalogTitle: title, offersTitle: title }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return "أدخل النصوص المطلوبة.";
  const { brand, headline, catalogTitle, offersTitle } = parsed.data;
  try { await prisma.$executeRaw`INSERT INTO "StorefrontSettings" ("id", "brand", "headline", "catalogTitle", "offersTitle") VALUES (1, ${brand}, ${headline}, ${catalogTitle}, ${offersTitle}) ON CONFLICT ("id") DO UPDATE SET "brand"=EXCLUDED."brand", "headline"=EXCLUDED."headline", "catalogTitle"=EXCLUDED."catalogTitle", "offersTitle"=EXCLUDED."offersTitle"`; } catch { return "تعذر الحفظ."; }
  refresh(); return "تم حفظ نصوص المتجر.";
}
export async function savePresentation(_state: string, form: FormData) {
  await requireRole(["ADMIN"]);
  const parsed = z.object({ productId: title, displayName: optional, productType: optional, offerLabel: optional, offerEnabled: z.enum(["yes", "no"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return "تحقق من بيانات العرض.";
  const { productId, displayName, productType, offerLabel, offerEnabled } = parsed.data;
  try { await prisma.$executeRaw`INSERT INTO "StorefrontProduct" ("productId", "displayName", "productType", "offerLabel", "offerEnabled") VALUES (${productId}, ${displayName || null}, ${productType || null}, ${offerLabel || null}, ${offerEnabled === "yes"}) ON CONFLICT ("productId") DO UPDATE SET "displayName"=EXCLUDED."displayName", "productType"=EXCLUDED."productType", "offerLabel"=EXCLUDED."offerLabel", "offerEnabled"=EXCLUDED."offerEnabled"`; } catch { return "تعذر الحفظ. تحقق من أن الصنف موجود."; }
  refresh(); return "تم حفظ طريقة عرض الصنف.";
}
