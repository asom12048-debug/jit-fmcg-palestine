import { apiError, requireRole } from "@/lib/authorize";
import { buildProcurementSummary } from "@/lib/procurement";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireRole(["ADMIN", "ACCOUNTANT"]);
    const items = await prisma.orderItem.findMany({
      where: { order: { status: "PENDING_PROCUREMENT" } },
      select: {
        orderId: true,
        productId: true,
        quantity: true,
        product: { select: { sku: true, name: true, unitSize: true, supplierId: true, supplier: { select: { name: true, phone: true, contactPerson: true } } } },
      },
    });
    const suppliers = buildProcurementSummary(items);
    return Response.json({
      generatedAt: new Date().toISOString(),
      totals: {
        suppliers: suppliers.length,
        products: suppliers.reduce((sum, supplier) => sum + supplier.products.length, 0),
        quantity: suppliers.reduce((sum, supplier) => sum + supplier.totalQuantity, 0),
      },
      suppliers,
    });
  } catch (error) {
    return apiError(error);
  }
}
