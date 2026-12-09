"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "./logout-button";
import { BoxIcon, ChartIcon, HomeIcon, ReceiptIcon, ShieldIcon, TruckIcon } from "./ui/icons";

const icons = { home: HomeIcon, box: BoxIcon, receipt: ReceiptIcon, truck: TruckIcon, chart: ChartIcon, shield: ShieldIcon };
type NavItem = { href: string; label: string; icon: keyof typeof icons };

export function HasadWorkspace({ title, brand, links, children }: { title: string; brand: string; links: NavItem[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = links.filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <div className="hasad-workspace" dir="rtl">
      <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
      <aside className="hasad-rail">
        <Link href={links[0].href} className="hasad-brand"><span className="hasad-leaf" aria-hidden="true" /><span>{brand}</span></Link>
        <nav aria-label="التنقل الرئيسي">
          {links.map(({ href, label, icon }) => {
            const Icon = icons[icon];
            return <Link href={href} key={href} aria-current={current?.href === href ? "page" : undefined}><Icon aria-hidden="true" /><span>{label}</span></Link>;
          })}
        </nav>
        <div className="hasad-exit"><LogoutButton /></div>
      </aside>
      <div className="hasad-body">
        <header className="hasad-top"><span>{current?.label ?? title}</span><span className="hasad-session"><ShieldIcon aria-hidden="true" />{title}</span></header>
        <main id="main-content" className="hasad-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
