import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

export type MonthlyShopCount = { month: string; registrations: bigint; current: boolean };

export async function loadMonthlyShopRegistrations() {
 await requireRole(["ADMIN"]);
 return prisma.$queryRaw<MonthlyShopCount[]>`
  WITH bounds AS (
   SELECT date_trunc('month', NOW() AT TIME ZONE 'Asia/Hebron') AS current_month
  ), months AS (
   SELECT g.month, b.current_month
   FROM bounds b CROSS JOIN LATERAL generate_series(
    b.current_month - INTERVAL '11 months', b.current_month, INTERVAL '1 month'
   ) AS g(month)
  ), totals AS (
   SELECT date_trunc('month', e."createdAt" AT TIME ZONE 'Asia/Hebron') AS month,
          COUNT(*) AS registrations
   FROM "ShopFieldEnrollment" e CROSS JOIN bounds b
   WHERE e."createdAt" >= ((b.current_month - INTERVAL '11 months') AT TIME ZONE 'Asia/Hebron')
     AND e."createdAt" <= NOW()
   GROUP BY 1
  )
  SELECT to_char(m.month, 'YYYY-MM') AS month,
         COALESCE(t.registrations, 0::bigint) AS registrations,
         m.month = m.current_month AS current
  FROM months m LEFT JOIN totals t ON t.month = m.month
  ORDER BY m.month`;
}
