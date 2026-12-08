import { requireRole } from "@/lib/authorize";
import { HasadWorkspace } from "@/components/hasad-workspace";
import "@/app/hasad-reference.css";

export default async function RetailerLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["RETAILER"]);
  return <HasadWorkspace brand="حصاد للأعمال" title="مساحة التاجر" links={[
    { href: "/retailer", label: "الرئيسية والسلة", icon: "home" },
    { href: "/retailer/catalog", label: "كتالوج المنتجات", icon: "box" },
    { href: "/retailer/orders", label: "طلباتي", icon: "truck" },
    { href: "/retailer/statements", label: "بيانات الطلب", icon: "receipt" },
    { href: "/retailer/rewards", label: "محفظة المكافآت", icon: "chart" },
  ]}>{children}</HasadWorkspace>;
}
