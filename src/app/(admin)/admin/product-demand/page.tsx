import { AdminShopDemand } from "@/components/admin-shop-demand";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";
export default async function ProductDemandPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <AdminShopDemand kind="product" params={await searchParams} />;
}
