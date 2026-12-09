import { revalidatePath } from "next/cache";
import { apiSuccess } from "@/lib/api-response";
import { apiError, requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({ wholesalePrice: z.coerce.number().positive(), discountPercentage: z.coerce.number().min(0).max(100), cashbackPercentage: z.coerce.number().min(0).max(100) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(["ADMIN"]);
    const { id } = await params;
    const values = schema.parse(await request.json());
    const product = await prisma.product.update({ where: { id }, data: values });
    for (const path of ["/admin/products", "/admin/products/merchandising", "/retailer", "/retailer/catalog", "/retailer/cart", "/api/products"]) revalidatePath(path);
    return apiSuccess({ id: product.id, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString(), updatedAt: product.updatedAt.toISOString() }, { request });
  } catch (error) {
    return apiError(error, request);
  }
}
