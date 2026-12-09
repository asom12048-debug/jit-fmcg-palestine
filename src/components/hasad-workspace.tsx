"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { LogoutButton } from "./logout-button";
import { BoxIcon, ChartIcon, HomeIcon, ReceiptIcon, ShieldIcon, TruckIcon } from "./ui/icons";
import { currentWorkspaceLink, workspaceGroup, workspaceSearch, workspaceShortcuts, type WorkspaceKind } from "@/lib/workspace-navigation";
import "./workspace-operations.css";

const icons = { home: HomeIcon, box: BoxIcon, receipt: ReceiptIcon, truck: TruckIcon, chart: ChartIcon, shield: ShieldIcon };
type NavItem = { href: string; label: string; icon: keyof typeof icons };
const introductions: Record<WorkspaceKind, string> = {
 admin: "تابع المؤشرات، ونظّم عمليات المحلات والمستودعات من مكان واحد.",
 accounting: "راجع الذمم والتحصيل والتسويات، وانتقل مباشرة إلى الكشف أو سجل التدقيق.",
 field: "تابع الوردية والتسليم، وافتح أدوات العمل الميداني المتاحة لحسابك.",
};

export function HasadWorkspace({ title, brand, links, children }: { title: string; brand: string; links: NavItem[]; children: React.ReactNode }) {
 const pathname = usePathname();
 const home = links[0]?.href ?? "/";
 const kind: WorkspaceKind | undefined = home === "/admin" ? "admin" : home === "/accounting/overview" || home === "/accounting" ? "accounting" : home === "/driver" ? "field" : undefined;
 return <WorkspaceFrame key={`${kind ?? "standard"}:${pathname}`} title={title} brand={brand} links={links} home={home} pathname={pathname} kind={kind}>{children}</WorkspaceFrame>;
}

function WorkspaceFrame({ title, brand, links, home, pathname, kind, children }: { title: string; brand: string; links: NavItem[]; home: string; pathname: string; kind?: WorkspaceKind; children: React.ReactNode }) {
 const [query, setQuery] = useState("");
 const [open, setOpen] = useState(false);
 const toggle = useRef<HTMLButtonElement>(null);
 const current = currentWorkspaceLink(pathname, links);
 const search = workspaceSearch(query);
 const groups = new Map<string, NavItem[]>();
 for (const item of links) {
  const group = kind ? workspaceGroup(kind, item.href) : "";
  if (search && !workspaceSearch(`${item.label} ${group}`).includes(search)) continue;
  const items = groups.get(group) ?? [];
  items.push(item);
  groups.set(group, items);
 }
 const shortcuts = kind && pathname === home ? workspaceShortcuts[kind].flatMap(href => links.filter(item => item.href === href)) : [];
 return <div className="hasad-workspace" data-ops-workspace={kind} dir="rtl">
  <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
  <aside className="hasad-rail" onKeyDown={event => { if (open && event.key === "Escape" && toggle.current?.getClientRects().length) { setOpen(false); toggle.current.focus(); } }}>
   <div className="ops-rail-heading"><Link href={home} className="hasad-brand"><span className="hasad-leaf" aria-hidden="true"/><span>{brand}</span></Link>
    {kind && <button ref={toggle} type="button" className="ops-nav-toggle" aria-expanded={open} aria-controls="workspace-navigation" onClick={() => setOpen(value => !value)}>{open ? "إغلاق القائمة" : "القائمة"}</button>}
   </div>
   <div id="workspace-navigation" className="ops-nav-panel" data-open={open}>
    {kind && <div className="ops-nav-search"><label htmlFor="workspace-search">بحث في أقسام المساحة</label><div><input id="workspace-search" type="search" value={query} maxLength={80} onChange={event => setQuery(event.target.value)} placeholder="مثال: التقارير"/></div></div>}
    <nav aria-label="التنقل الرئيسي">
     {Array.from(groups, ([group, items]) => <div className="ops-nav-group" key={group}>{group && <p>{group}</p>}{items.map(({ href, label, icon }) => {
      const Icon = icons[icon];
      return <Link href={href} key={href} aria-current={current?.href === href ? "page" : undefined} onClick={() => { if (pathname === href) setOpen(false); }}><Icon aria-hidden="true"/><span>{label}</span></Link>;
     })}</div>)}
    </nav>
    {kind && search && <p className="ops-search-status" role="status">{groups.size ? `${Array.from(groups.values()).reduce((n, items) => n + items.length, 0).toLocaleString("ar-PS")} نتيجة` : "ما في أقسام مطابقة."}</p>}
    <div className="hasad-exit"><LogoutButton/></div>
   </div>
  </aside>
  <div className="hasad-body">
   <header className="hasad-top"><span>{current?.label ?? title}</span><span className="hasad-session"><ShieldIcon aria-hidden="true"/>{title}</span></header>
   <main id="main-content" className="hasad-content" tabIndex={-1}>
    {kind && shortcuts.length > 0 && <section className="ops-launchpad" aria-labelledby="workspace-shortcuts"><div><p className="ops-kicker">مساحة العمل</p><h2 id="workspace-shortcuts">{title}</h2><p>{introductions[kind]}</p></div><nav aria-label="اختصارات العمل" className="ops-shortcut-grid">{shortcuts.map(({ href, label, icon }) => { const Icon = icons[icon]; return <Link href={href} key={href}><Icon aria-hidden="true"/><span>{label}</span><span aria-hidden="true">←</span></Link>; })}</nav></section>}
    {children}
   </main>
  </div>
 </div>;
}
