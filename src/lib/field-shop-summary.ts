import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

type AgentShopTotal = { id: string; name: string; enabled: boolean; total: bigint; activated: bigint; pending: bigint };

export async function loadAgentShopTotals() {
 await requireRole(["ADMIN"]);
 return prisma.$queryRaw<AgentShopTotal[]>`
  SELECT u."id", u."name", a."enabled",
   COUNT(e."storeId") AS total,
   COUNT(e."storeId") FILTER (WHERE e."activatedAt" IS NOT NULL) AS activated,
   COUNT(e."storeId") FILTER (WHERE e."activatedAt" IS NULL) AS pending
  FROM "ShopFieldAgent" a
  JOIN "User" u ON u."id" = a."userId"
  LEFT JOIN "ShopFieldEnrollment" e ON e."agentId" = a."userId"
  GROUP BY u."id", u."name", a."enabled"
  ORDER BY u."name", u."id"`;
}
