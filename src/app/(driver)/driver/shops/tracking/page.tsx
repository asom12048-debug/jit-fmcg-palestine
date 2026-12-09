import { FieldShopDashboard } from "@/components/field-shop-dashboard";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";

export default async function MyFieldShopsPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <FieldShopDashboard audience="agent" params={await searchParams} />;
}
