import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

type AssignedLocation = { orderId: string; latitude: number | null; longitude: number | null; registeredLatitude: number | null; registeredLongitude: number | null; phone: string | null };

export async function loadDriverOrderGps(shiftId: string) {
 const session = await requireRole(["DRIVER"]);
 return prisma.$queryRaw<AssignedLocation[]>`
  SELECT o."id" AS "orderId", d."latitude"::double precision, d."longitude"::double precision,
   p."latitude"::double precision AS "registeredLatitude", p."longitude"::double precision AS "registeredLongitude", p."phone"
  FROM "Order" o
  JOIN "DriverShift" sh ON sh."id" = o."shiftId"
  JOIN "RetailerStore" store ON store."id" = o."retailerId"
  LEFT JOIN "OrderShopDestination" d ON d."orderId" = o."id"
  LEFT JOIN "RetailerPhoneAccount" p ON p."userId" = store."ownerId"
  WHERE sh."id" = ${shiftId} AND sh."driverId" = ${session.user.id} AND sh."status" = 'OPEN'
   AND o."status" = 'LOADED_ON_VEHICLE'
   AND (NOT EXISTS (SELECT 1 FROM "DeliveryStop" s WHERE s."orderId" = o."id")
    OR EXISTS (SELECT 1 FROM "DeliveryStop" s JOIN "DeliveryRun" r ON r."id" = s."runId"
      WHERE s."orderId" = o."id" AND r."driverId" = sh."driverId"
       AND s."status" IN ('PLANNED','LOADED','OUT_FOR_DELIVERY') AND r."status" IN ('PLANNED','LOADED','OUT_FOR_DELIVERY')))`;
}
