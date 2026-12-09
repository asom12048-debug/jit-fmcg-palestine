import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { FieldShopDashboard } from "@/components/field-shop-dashboard";
import { FieldShopSummary } from "@/components/field-shop-summary";
import { MonthlyShopRegistrationChart } from "@/components/monthly-shop-registration-chart";
import { shopFilters, type ShopDashboardParams } from "@/lib/field-shop-dashboard";

export default async function AdminFieldShopsPage({ searchParams }: { searchParams: Promise<ShopDashboardParams> }) {
 await requireRole(["ADMIN"]);
 const params = await searchParams;
 const { agent } = shopFilters(params);
 return <><nav className="field-shop-pages" aria-label="أقسام متابعة الطلبات"><Link className="btn btn-secondary" href={`/admin/field-shops/demand${agent ? `?${new URLSearchParams({ agent })}` : ""}`}>ترتيب المحلات حسب الطلب</Link><Link className="btn btn-secondary" href="/admin/product-demand">الطلب على المنتجات</Link></nav><FieldShopSummary /><MonthlyShopRegistrationChart /><FieldShopDashboard audience="admin" params={params} /></>;
}
