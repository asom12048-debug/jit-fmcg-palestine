import { requireRole } from "@/lib/authorize";
import { storefrontProducts, storefrontSettings } from "@/lib/storefront";
import { WholesaleCatalog } from "@/components/wholesale-catalog";
import "../wholesale-offers.css";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const session = await requireRole(["RETAILER"]);
  const { product } = await searchParams;
  const [products, settings] = await Promise.all([storefrontProducts(), storefrontSettings()]);
  const initialId = typeof product === "string" ? product : undefined;
  return <WholesaleCatalog key={`${session.user.id}:${initialId ?? "all"}`} scope={session.user.id} products={products} title={settings.catalogTitle} initialId={initialId} />;
}
