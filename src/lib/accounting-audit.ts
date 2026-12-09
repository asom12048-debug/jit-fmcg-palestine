import { requireRole } from "@/lib/authorize";
import { financePage } from "@/lib/accounting-report";
import { prisma } from "@/lib/prisma";

export type AuditParams = Record<string, string | string[] | undefined>;
type AuditEntry = { action: "RECEIVABLE_PAYMENT" | "SHIFT_SETTLED"; movementId: string; resourceId: string; actor: string; actorRole: "ADMIN" | "ACCOUNTANT"; amount: string; beforeAmount: string; afterAmount: string; reference: string | null; createdAt: Date };

export async function loadAccountingAudit(params: AuditParams) {
 const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
 const isAdmin = session.user.role === "ADMIN";
 const actorId = session.user.id;
 const action = params.action === "RECEIVABLE_PAYMENT" || params.action === "SHIFT_SETTLED" ? params.action : "";
 const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
 const page = financePage(params.page);
 const rows = await prisma.$queryRaw<AuditEntry[]>`
  SELECT a."action", a."movementId", a."resourceId", u."name" AS actor, a."actorRole", a."amount"::text,
   a."beforeAmount"::text, a."afterAmount"::text, a."reference", a."createdAt"
  FROM "AccountingAudit" a JOIN "User" u ON u."id" = a."actorId"
  WHERE (${isAdmin}::boolean OR (a."actorId" = ${actorId} AND a."actorRole" = 'ACCOUNTANT'))
   AND (${action} = '' OR a."action" = ${action})
   AND strpos(lower(concat_ws(' ', a."resourceId", a."movementId", a."reference", u."name")), lower(${q})) > 0
  ORDER BY a."createdAt" DESC, a."action", a."movementId" LIMIT 26 OFFSET ${(page - 1) * 25}::int`;
 return { rows: rows.slice(0, 25), hasNext: rows.length > 25, page, action, q, isAdmin };
}
