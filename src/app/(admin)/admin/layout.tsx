import "@/app/warehouse.css";
import "@/app/warehouse-report.css";
import "@/app/admin.css";
import "@/app/procurement.css";
import "@/app/fulfillment.css";
import "@/app/delivery.css";
import "@/app/hasad-reference.css";
import { requireRole } from "@/lib/authorize";
import { HasadWorkspace } from "@/components/hasad-workspace";

type WorkspaceLinks = React.ComponentProps<typeof HasadWorkspace>["links"];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
  const adminLinks: WorkspaceLinks = session.user.role === "ADMIN" ? [{ href: "/admin/campaigns", label: "الحملات المجدولة", icon: "chart" }, { href: "/admin/retailer-locations", label: "مواقع المحلات", icon: "truck" }, { href: "/admin/shop-enrollment", label: "تسجيل المحلات والبونص", icon: "receipt" }, { href: "/admin/field-shops", label: "متابعة محلات المندوبين", icon: "box" }] : [];
  return <HasadWorkspace title={session.user.role === "ADMIN" ? "مركز التحكم" : "مساحة المحاسب"} brand="حصاد | الإدارة" links={[
    { href: "/admin", label: "لوحة المؤشرات", icon: "home" },
    { href: "/admin/products", label: "الأصناف والعروض", icon: "box" },
    ...adminLinks,
    { href: "/admin/warehouse", label: "المستودعات", icon: "box" },
    { href: "/admin/warehouse/fulfillment", label: "حجز وتجهيز الطلبات", icon: "receipt" },
    { href: "/admin/warehouse/delivery", label: "التحميل والتسليم", icon: "truck" },
    { href: "/admin/warehouse/reports/delivery-proofs", label: "إثباتات التسليم", icon: "shield" },
    { href: "/admin/procurement", label: "المشتريات", icon: "receipt" },
    { href: "/admin/shifts", label: "الورديات", icon: "chart" },
  ]}>{children}</HasadWorkspace>;
}
