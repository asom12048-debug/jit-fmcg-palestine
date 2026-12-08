"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

const fields = z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(160), category: z.string().trim().min(1).max(100), brand: z.string().trim().max(100), unitSize: z.string().trim().min(1).max(100), active: z.enum(["yes", "no"]) });

export async function updateCatalogProduct(_previous: string, form: FormData): Promise<string> {
  try { await requireRole(["ADMIN"]); } catch { return "التعديل متاح للمدير فقط."; }
  const parsed = fields.safeParse({ id: form.get("id"), name: form.get("name"), category: form.get("category"), brand: form.get("brand"), unitSize: form.get("unitSize"), active: form.get("active") });
  if (!parsed.success) return "تحقق من الاسم والقسم ووصف العلبة قبل الحفظ.";
  const { id, name, category, brand, unitSize, active } = parsed.data;
  try {
    const saved = await prisma.product.updateMany({ where: { id, OR: [{ orderItems: { none: {} } }, { name, unitSize }] }, data: { name, category, brand: brand || null, unitSize, isActive: active === "yes" } });
    if (!saved.count) return "الصنف غير موجود، أو له طلبات سابقة تمنع تغيير الاسم أو وصف العلبة حاليًا.";
  } catch { return "تعذر حفظ الصنف. حاول مجددًا."; }
  revalidatePath("/admin/products");
  revalidatePath("/retailer");
  revalidatePath("/api/products");
  return "تم حفظ بيانات الصنف.";
}
