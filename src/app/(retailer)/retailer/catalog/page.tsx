import { requireRole } from "@/lib/authorize";
import { storefrontProducts, storefrontSettings } from "@/lib/storefront";
import { WholesaleCatalog } from "@/components/wholesale-catalog";
import "../wholesale-offers.css";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  await requireRole(["RETAILER"]);
  const { product } = await searchParams;
  const [products, settings] = await Promise.all([storefrontProducts(), storefrontSettings()]);
  return <WholesaleCatalog products={products} title={settings.catalogTitle} initialId={typeof product === "string" ? product : undefined} />;
}
