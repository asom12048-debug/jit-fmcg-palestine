import "../../driver.css";
import { Shell } from "@/components/shell";
import { currentFieldAgent } from "@/lib/shop-field-agents";

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
 const agent = await currentFieldAgent();
 return <Shell title="لوحة السائق" links={[{ href: "/driver", label: "الوردية والتسليم" }, { href: "/driver/locations", label: "مواقع المحلات" }, ...(agent ? [{ href: "/driver/shops", label: "إضافة محل" }, { href: "/driver/shops/tracking", label: "محلاتي" }] : [])]}>{children}</Shell>;
}
