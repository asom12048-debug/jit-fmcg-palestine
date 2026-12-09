import type { CSSProperties } from "react";
import { requireRole } from "@/lib/authorize";
import { HasadWorkspace } from "@/components/hasad-workspace";
import "@/app/hasad-reference.css";
import "./storefront-artwork.css";

const artwork = { "--hasad-grocery-art": "url('/hasad/grocery-illustration.webp')" } as CSSProperties;

export default async function RetailerLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["RETAILER"]);
  return <div className="hasad-storefront-artwork" style={artwork}><HasadWorkspace brand="حصاد للأعمال" title="مساحة التاجر" links={[
    { href: "/retailer", label: "الرئيسية", icon: "home" },
    { href: "/retailer/catalog", label: "كتالوج المنتجات", icon: "box" },
    { href: "/retailer/cart", label: "سلة الطلب", icon: "receipt" },
    { href: "/retailer/orders", label: "طلباتي", icon: "truck" },
    { href: "/retailer/statements", label: "بيانات الطلب", icon: "receipt" },
    { href: "/retailer/rewards", label: "محفظة المكافآت", icon: "chart" },
    { href: "/retailer/notifications", label: "الإشعارات", icon: "receipt" },
    { href: "/retailer/favorites", label: "مفضّلة الحساب", icon: "box" },
    { href: "/retailer/campaigns", label: "العروض المجدولة", icon: "chart" },
  ]}>{children}</HasadWorkspace></div>;
}
