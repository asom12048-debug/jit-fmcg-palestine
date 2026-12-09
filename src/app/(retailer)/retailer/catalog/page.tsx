import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { storefrontProducts, storefrontSettings } from "@/lib/storefront";
import { WholesaleCatalog } from "@/components/wholesale-catalog";
import "../wholesale-offers.css";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const session = await requireRole(["RETAILER"]);
  const { product } = await searchParams;
  const [products, settings, favorites] = await Promise.all([
    storefrontProducts(),
    storefrontSettings(),
    prisma.$queryRaw<{ productId: string }[]>`SELECT "productId" FROM "HasadFavorite" WHERE "ownerId" = ${session.user.id}`,
  ]);
  const initialId = typeof product === "string" ? product : undefined;
  return <WholesaleCatalog key={`${session.user.id}:${initialId ?? "all"}`} favoriteIds={favorites.map(row => row.productId)} products={products} title={settings.catalogTitle} initialId={initialId} />;
}
