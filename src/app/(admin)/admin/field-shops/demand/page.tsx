import { AdminShopDemand } from "@/components/admin-shop-demand";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";
export default async function ShopDemandPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <AdminShopDemand kind="shop" params={await searchParams} />;
}
