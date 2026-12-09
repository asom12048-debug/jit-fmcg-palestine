import "@/app/admin.css";
import "@/app/hasad-reference.css";
import { requireRole } from "@/lib/authorize";
import { HasadWorkspace } from "@/components/hasad-workspace";

export default async function AccountingLayout({ children }: { children: React.ReactNode }) {
 const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
 const links: React.ComponentProps<typeof HasadWorkspace>["links"] = [{ href: "/accounting", label: "التقارير المالية", icon: "chart" }, { href: "/accounting/receivables", label: "الذمم والدفعات", icon: "receipt" }, { href: "/accounting/shifts", label: "تسوية الورديات", icon: "receipt" }];
 if (session.user.role === "ADMIN") links.push({ href: "/admin", label: "مركز التحكم", icon: "home" });
 return <HasadWorkspace title="الحسابات والتسويات" brand="حصاد | الحسابات" links={links}>{children}</HasadWorkspace>;
}
