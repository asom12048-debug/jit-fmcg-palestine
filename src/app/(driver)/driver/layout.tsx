import "../../driver.css";
import "../driver-workspace.css";
import "@/app/hasad-reference.css";
import { HasadWorkspace } from "@/components/hasad-workspace";
import { currentFieldAgent } from "@/lib/shop-field-agents";

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
 const agent = await currentFieldAgent();
 const links: React.ComponentProps<typeof HasadWorkspace>["links"] = [
  { href: "/driver", label: "الوردية والتسليم", icon: "truck" },
  { href: "/driver/locations", label: "مواقع المحلات", icon: "box" },
 ];
 if (agent) links.push({ href: "/driver/shops", label: "إضافة محل", icon: "receipt" }, { href: "/driver/shops/tracking", label: "محلاتي", icon: "chart" }, { href: "/driver/customer-orders", label: "طلبات عملائي", icon: "receipt" });
 return <HasadWorkspace title={agent ? "مساحة المندوب" : "لوحة السائق"} brand="زوّادة | العمل الميداني" links={links}>{children}</HasadWorkspace>;
}
