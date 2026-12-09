import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

export async function currentFieldAgent() {
 const session = await requireRole(["DRIVER"]);
 const [grant] = await prisma.$queryRaw<{ userId: string }[]>`SELECT "userId" FROM "ShopFieldAgent" WHERE "userId" = ${session.user.id} AND "enabled"`;
 return grant?.userId ?? null;
}
export type FieldEnrollment = { storeId: string; shopName: string; activatedAt: Date | null; bonus: string | null; paidAt: Date | null; payrollRef: string | null };
export async function fieldEnrollments(agentId: string | null) {
 return prisma.$queryRaw<FieldEnrollment[]>`SELECT e."storeId", s."shopName", e."activatedAt", e."bonusAmount"::text AS bonus, e."paidAt", e."payrollRef" FROM "ShopFieldEnrollment" e JOIN "RetailerStore" s ON s."id" = e."storeId" WHERE (${agentId}::text IS NULL OR e."agentId" = ${agentId}) ORDER BY e."createdAt" DESC, e."storeId" DESC LIMIT 100`;
}
