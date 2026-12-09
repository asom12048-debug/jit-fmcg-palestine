import { FieldShopDashboard } from "@/components/field-shop-dashboard";
import { FieldShopSummary } from "@/components/field-shop-summary";
import { MonthlyShopRegistrationChart } from "@/components/monthly-shop-registration-chart";
import type { ShopDashboardParams } from "@/lib/field-shop-dashboard";

export default async function AdminFieldShopsPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 return <><FieldShopSummary /><MonthlyShopRegistrationChart /><FieldShopDashboard audience="admin" params={await searchParams} /></>;
}
