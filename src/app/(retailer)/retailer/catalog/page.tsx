import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { storefrontProducts, storefrontSettings } from "@/lib/storefront";
import { WholesaleCatalog } from "@/components/wholesale-catalog";
import "../wholesale-offers.css";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  await requireRole(["RETAILER"]);
  const { product } = await searchParams;
  const [products, settings] = await Promise.all([storefrontProducts(), storefrontSettings()]);
  const initialId = typeof product === "string" ? product : undefined;
  return <><div className="section-header"><Link className="btn btn-primary" href="/retailer/cart">فتح سلة الطلب</Link></div><WholesaleCatalog key={initialId ?? "all"} products={products} title={settings.catalogTitle} initialId={initialId} /></>;
}
