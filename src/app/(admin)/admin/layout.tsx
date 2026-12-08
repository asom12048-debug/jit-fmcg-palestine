import "@/app/warehouse.css";
import "@/app/warehouse-report.css";
import "@/app/admin.css";
import "@/app/procurement.css";
import "@/app/fulfillment.css";
import "@/app/delivery.css";
import { requireRole } from "@/lib/authorize";
import { Shell } from "@/components/shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["ADMIN", "ACCOUNTANT"]);
  return <Shell title="مركز التحكم" links={[{ href: "/admin", label: "لوحة المؤشرات" }, { href: "/admin/warehouse", label: "المستودعات" }, { href: "/admin/warehouse/fulfillment", label: "حجز وتجهيز الطلبات" }, { href: "/admin/warehouse/delivery", label: "التحميل والتسليم" }, { href: "/admin/warehouse/reports/delivery-proofs", label: "إثباتات التسليم" }, { href: "/admin/products", label: "الأصناف والعروض" }, { href: "/admin/procurement", label: "المشتريات" }, { href: "/admin/shifts", label: "الورديات" }]}>{children}</Shell>;
}
