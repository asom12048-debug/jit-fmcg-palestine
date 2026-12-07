import "../../driver.css";
import { Shell } from "@/components/shell";

export default function DriverLayout({ children }: { children: React.ReactNode }) {
  return <Shell title="لوحة السائق" links={[{ href: "/driver", label: "الوردية والتسليم" }]}>{children}</Shell>;
}
