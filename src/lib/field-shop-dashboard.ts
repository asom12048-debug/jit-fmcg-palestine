import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { currentFieldAgent } from "@/lib/shop-field-agents";

export type ShopDashboardParams = Record<string, string | string[] | undefined>;
export const SHOP_PAGE_SIZE = 25;
export const SHOP_EXPORT_LIMIT = 5000;
export function shopFilters(params: ShopDashboardParams) {
 const text = (value: string | string[] | undefined, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
 const page = text(params.page, 10);
 return { agent: text(params.agent, 160), q: text(params.q, 120), status: params.status === "active" || params.status === "pending" ? params.status : "", page: /^\d{1,6}$/.test(page) ? Math.max(1, Number(page)) : 1 };
}
type Agent = { id: string; name: string; enabled: boolean };
export type ShopReportRow = { storeId: string; shopName: string; agentName: string; city: string; zone: string; address: string | null; latitude: number | null; longitude: number | null; createdAt: Date; activatedAt: Date | null };

export async function loadFieldShopDashboard(audience: "admin" | "agent", params: ShopDashboardParams, mode: "page" | "export" = "page") {
 const filters = shopFilters(params);
 let scope: string | null = null;
 let agents: Agent[] = [];
 if (audience === "admin") {
  await requireRole(["ADMIN"]);
  if (mode === "page") agents = await prisma.$queryRaw<Agent[]>`SELECT u."id", u."name", a."enabled" FROM "ShopFieldAgent" a JOIN "User" u ON u."id" = a."userId" ORDER BY u."name", u."id"`;
  scope = filters.agent || null;
 } else {
  scope = await currentFieldAgent();
  if (!scope) return null;
  filters.agent = "";
 }
 const limit = mode === "export" ? SHOP_EXPORT_LIMIT : SHOP_PAGE_SIZE;
 const offset = mode === "export" ? 0 : (filters.page - 1) * SHOP_PAGE_SIZE;
 const rows = await prisma.$queryRaw<ShopReportRow[]>`
  WITH filters AS (SELECT ${scope}::text AS agent, ${filters.q}::text AS query, ${filters.status}::text AS status)
  SELECT e."storeId", s."shopName", u."name" AS "agentName", s."city", s."zone", s."address", p."latitude", p."longitude", e."createdAt", e."activatedAt"
  FROM "ShopFieldEnrollment" e JOIN "RetailerStore" s ON s."id" = e."storeId"
  JOIN "User" u ON u."id" = e."agentId" LEFT JOIN "RetailerPhoneAccount" p ON p."userId" = s."ownerId"
  CROSS JOIN filters f
  WHERE (f.agent IS NULL OR e."agentId" = f.agent)
    AND (f.query = '' OR strpos(lower(concat_ws(' ', s."shopName", s."city", s."zone")), lower(f.query)) > 0)
    AND (f.status = '' OR (f.status = 'active' AND e."activatedAt" IS NOT NULL) OR (f.status = 'pending' AND e."activatedAt" IS NULL))
  ORDER BY e."createdAt" DESC, e."storeId" DESC LIMIT ${limit + 1}::int OFFSET ${offset}::int`;
 return { filters, agents, shops: rows.slice(0, limit), hasNext: rows.length > limit };
}
