import { FieldShopDashboard } from "@/components/field-shop-dashboard";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";

export default async function AdminFieldShopsPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <FieldShopDashboard audience="admin" params={await searchParams} />;
}
