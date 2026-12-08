import { apiSuccess } from "@/lib/api-response";
import { apiError } from "@/lib/authorize";
import { netPrice } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const rows = await prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
    const products = rows.map((product) => ({ ...product, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString(), netPrice: netPrice(product.wholesalePrice, product.discountPercentage).toString() }));
    return apiSuccess(products, { request });
  } catch (error) {
    return apiError(error, request);
  }
}
