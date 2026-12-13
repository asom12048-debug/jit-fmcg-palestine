import { apiErrorResponse, apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { securityAudit } from "@/lib/security-audit";
import { z } from "zod";

const safeText = (min: number, max: number) => z.string().trim().min(min).max(max).refine(value => !/[\u0000-\u001f\u007f]/.test(value), "CONTROL_CHARACTERS_NOT_ALLOWED");
const schema = z.object({
  code: z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/).transform(value => value.toUpperCase()),
  name: safeText(2, 100), city: safeText(2, 80), address: safeText(1, 250).optional(),
}).strict();
const locations = [["REC", "منطقة الاستلام", "RECEIVING"], ["STO", "التخزين العام", "STORAGE"], ["PICK", "منطقة التجهيز", "PICKING"], ["STAGE", "منطقة التحميل", "STAGING"], ["QUAR", "الحجر والفحص", "QUARANTINE"], ["DMG", "منطقة التالف", "DAMAGED"]] as const;

export async function POST(request: Request) {
  try {
    const session = await requireRole(["ADMIN"]);
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE");
    const input = schema.parse(await request.json());
    const existing = await prisma.warehouse.findUnique({ where: { code: input.code }, select: { id: true } });
    if (existing) return apiErrorResponse(409, "DUPLICATE_WAREHOUSE", { request });
    const warehouse = await prisma.warehouse.create({
      data: { code: input.code, name: input.name, city: input.city, address: input.address ?? null, locations: { create: locations.map(([code, name, type]) => ({ code, name, type })) } },
      select: { id: true, code: true, name: true, city: true, status: true, locations: { select: { id: true, code: true, name: true, type: true } } },
    });
    securityAudit(request, { action: "WAREHOUSE_CREATE", result: "SUCCESS", actorId: session.user.id, actorRole: session.user.role, resourceType: "Warehouse", resourceId: warehouse.id, metadata: { code: warehouse.code, city: warehouse.city } });
    return apiSuccess(warehouse, { request, status: 201 });
  } catch (error) { return apiError(error, request); }
}
