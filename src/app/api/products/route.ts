import { apiSuccess } from "@/lib/api-response";
import { apiError } from "@/lib/authorize";
import { netPrice } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { storefrontPresentation } from "@/lib/storefront";

export async function GET(request: Request) {
  try {
    const [rows, labels] = await Promise.all([prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }), storefrontPresentation()]);
    const map = new Map(labels.map(label => [label.productId,label]));
    const products = rows.map(product => ({ ...product, name: map.get(product.id)?.displayName ?? product.name, productType: map.get(product.id)?.productType ?? null, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString(), netPrice: netPrice(product.wholesalePrice, product.discountPercentage).toString() }));
    return apiSuccess(products, { request });
  } catch (error) { return apiError(error, request); }
}
