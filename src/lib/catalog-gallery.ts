import { prisma } from "@/lib/prisma";

export async function catalogGalleries(onlyActive: boolean) {
  const rows = await prisma.$queryRaw<{ id: string; productId: string }[]>`SELECT g."id"::text AS "id", g."productId" FROM "CatalogGalleryImage" g JOIN "Product" p ON p."id" = g."productId" WHERE (NOT ${onlyActive} OR p."isActive") ORDER BY g."productId", g."sortOrder" NULLS LAST, g."slot"`;
  const groups = new Map<string, string[]>();
  for (const row of rows) {
    const ids = groups.get(row.productId) ?? [];
    ids.push(row.id);
    groups.set(row.productId, ids);
  }
  return groups;
}
