import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

type AgentShopTotal = { id: string; name: string; enabled: boolean; total: bigint; activated: bigint; pending: bigint; totalSales: string };

export async function loadAgentShopTotals() {
 await requireRole(["ADMIN"]);
 return prisma.$queryRaw<AgentShopTotal[]>`
  SELECT u."id", u."name", a."enabled",
   COUNT(e."storeId") AS total,
   COUNT(e."storeId") FILTER (WHERE e."activatedAt" IS NOT NULL) AS activated,
   COUNT(e."storeId") FILTER (WHERE e."activatedAt" IS NULL) AS pending,
   COALESCE(SUM(sales.amount), 0.00)::text AS "totalSales"
  FROM "ShopFieldAgent" a
  JOIN "User" u ON u."id" = a."userId"
  LEFT JOIN "ShopFieldEnrollment" e ON e."agentId" = a."userId"
  LEFT JOIN LATERAL (
   SELECT SUM(o."finalPayableCod") AS amount
   FROM "Order" o
   WHERE o."retailerId" = e."storeId"
     AND o."status" IN ('DELIVERED_PAID', 'DELIVERED_CREDIT')
  ) sales ON TRUE
  GROUP BY u."id", u."name", a."enabled"
  ORDER BY u."name", u."id"`;
}
