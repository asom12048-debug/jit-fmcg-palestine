import { FieldShopDashboard } from "@/components/field-shop-dashboard";
import { FieldShopSummary } from "@/components/field-shop-summary";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";

export default async function AdminFieldShopsPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <><FieldShopSummary /><FieldShopDashboard audience="admin" params={await searchParams} /></>;
}
