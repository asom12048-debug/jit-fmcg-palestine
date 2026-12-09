"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

type State = string;
function refresh() { revalidatePath("/admin/shop-enrollment"); revalidatePath("/driver/shops"); }
export async function changeFieldGrant(_state: State, form: FormData) {
 const session = await requireRole(["ADMIN"]);
 const email = form.get("email"), mode = form.get("mode");
 if (typeof email !== "string" || email.length > 254 || (mode !== "grant" && mode !== "revoke")) return "تحقق من البريد والإجراء.";
 try {
  const count = await prisma.$executeRaw`INSERT INTO "ShopFieldAgent" ("userId", "grantedBy", "enabled") SELECT "id", ${session.user.id}, ${mode === "grant"} FROM "User" WHERE "email" = ${email.trim().toLowerCase()} AND "role" = 'DRIVER' ON CONFLICT ("userId") DO UPDATE SET "grantedBy" = EXCLUDED."grantedBy", "enabled" = EXCLUDED."enabled"`;
  if (count !== 1) return "لم يتم العثور على حساب سائق بهذا البريد.";
  refresh(); return mode === "grant" ? "تم تفعيل صلاحية المندوب." : "تم إيقاف صلاحية المندوب.";
 } catch { return "تعذّر حفظ الصلاحية."; }
}
export async function reviewShopBonus(_state: State, form: FormData) {
 const session = await requireRole(["ADMIN"]);
 const id = form.get("storeId"), mode = form.get("mode"), amount = form.get("amount"), ref = form.get("payrollRef");
 if (typeof id !== "string" || !id || id.length > 160) return "بيانات المحل غير صالحة.";
 try {
  let count = 0;
  if (mode === "approve" && typeof amount === "string" && /^\d{1,8}(?:\.\d{1,2})?$/.test(amount) && Number(amount) > 0) {
   count = await prisma.$executeRaw`UPDATE "ShopFieldEnrollment" SET "bonusAmount" = ${amount}::numeric, "approvedAt" = NOW(), "approvedBy" = ${session.user.id} WHERE "storeId" = ${id} AND "activatedAt" IS NOT NULL AND "approvedAt" IS NULL`;
  } else if (mode === "paid" && typeof ref === "string" && ref.trim().length > 0 && ref.trim().length <= 80) {
   count = await prisma.$executeRaw`UPDATE "ShopFieldEnrollment" SET "paidAt" = NOW(), "paidBy" = ${session.user.id}, "payrollRef" = ${ref.trim()} WHERE "storeId" = ${id} AND "approvedAt" IS NOT NULL AND "paidAt" IS NULL`;
  } else return "أدخل مبلغًا صالحًا أو مرجع الراتب.";
  if (count !== 1) return "لم يتم التغيير. راجع تفعيل المحل وحالة المكافأة.";
  refresh(); return mode === "approve" ? "تم اعتماد المكافأة." : "تم تسجيل الصرف، من دون إرسال دفعة.";
 } catch { return "تعذّر حفظ حالة المكافأة."; }
}
