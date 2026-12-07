import { apiSuccess } from "@/lib/api-response";
import { apiError, HttpError, requireRole } from "@/lib/authorize";
import { D } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ driverId: z.string(), orderIds: z.array(z.string()).min(1) });

export async function POST(request: Request) {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT"]);
    const input = schema.parse(await request.json());
    const shift = await prisma.$transaction(async (transaction) => {
      const driver = await transaction.user.findFirst({ where: { id: input.driverId, role: "DRIVER" } });
      if (!driver) throw new HttpError(400, "INVALID_DRIVER");
      const orders = await transaction.order.findMany({ where: { id: { in: input.orderIds }, status: "PENDING_PROCUREMENT", shiftId: null } });
      if (orders.length !== new Set(input.orderIds).size) throw new HttpError(409, "ORDER_ASSIGNMENT_CONFLICT");
      const loaded = orders.reduce((sum, order) => sum.add(order.finalPayableCod), D(0));
      const created = await transaction.driverShift.create({ data: { driverId: driver.id, totalLoadedValue: loaded } });
      await transaction.order.updateMany({ where: { id: { in: input.orderIds } }, data: { shiftId: created.id, status: "LOADED_ON_VEHICLE" } });
      return created;
    });
    return apiSuccess({ shiftId: shift.id, driverId: shift.driverId, status: shift.status, totalLoadedValue: shift.totalLoadedValue.toString() }, { request, status: 201 });
  } catch (error) {
    return apiError(error, request);
  }
}
