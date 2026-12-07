import { apiError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ code: z.string().trim().min(2).max(20).transform(v => v.toUpperCase()), name: z.string().trim().min(2).max(100), city: z.string().trim().min(2).max(80), address: z.string().trim().max(250).optional() });
const locations = [["REC", "منطقة الاستلام", "RECEIVING"], ["STO", "التخزين العام", "STORAGE"], ["PICK", "منطقة التجهيز", "PICKING"], ["STAGE", "منطقة التحميل", "STAGING"], ["QUAR", "الحجر والفحص", "QUARANTINE"], ["DMG", "منطقة التالف", "DAMAGED"]] as const;

export async function POST(request: Request) {
  try {
    await requireRole(["ADMIN"]); const input = schema.parse(await request.json());
    const existing = await prisma.warehouse.findUnique({ where: { code: input.code } });
    if (existing) return Response.json({ error: "DUPLICATE_WAREHOUSE" }, { status: 409 });
    const warehouse = await prisma.warehouse.create({ data: { ...input, address: input.address || null, locations: { create: locations.map(([code, name, type]) => ({ code, name, type })) } }, include: { locations: true } });
    return Response.json(warehouse, { status: 201 });
  } catch (error) { return apiError(error); }
}
