import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authorize";

export type ShopDestination = { orderId: string; shopName: string; city: string; zone: string; address: string; latitude: number; longitude: number };
export async function orderShopDestinations(audience: "ADMIN" | "DRIVER", before: string | null = null) {
  const session = await requireRole([audience]);
  if (audience === "ADMIN") return prisma.$queryRaw<ShopDestination[]>`SELECT d.* FROM "OrderShopDestination" d WHERE (${before}::text IS NULL OR d."orderId" < ${before}) ORDER BY d."orderId" DESC LIMIT 51`;
  return prisma.$queryRaw<ShopDestination[]>`SELECT d.* FROM "OrderShopDestination" d JOIN "Order" o ON o."id" = d."orderId" WHERE (${before}::text IS NULL OR d."orderId" < ${before}) AND (EXISTS (SELECT 1 FROM "DeliveryStop" s JOIN "DeliveryRun" r ON r."id" = s."runId" WHERE s."orderId" = o."id" AND r."driverId" = ${session.user.id} AND r."status" IN ('PLANNED','LOADED','OUT_FOR_DELIVERY') AND s."status" IN ('PLANNED','LOADED','OUT_FOR_DELIVERY')) OR (o."status" = 'LOADED_ON_VEHICLE' AND NOT EXISTS (SELECT 1 FROM "DeliveryStop" s WHERE s."orderId" = o."id") AND EXISTS (SELECT 1 FROM "DriverShift" sh WHERE sh."id" = o."shiftId" AND sh."driverId" = ${session.user.id} AND sh."status" = 'OPEN'))) ORDER BY d."orderId" DESC LIMIT 51`;
}
