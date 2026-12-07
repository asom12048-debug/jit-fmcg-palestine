import Link from "next/link";
import { LogoutButton } from "./logout-button";
import { BoxIcon, ChartIcon, HomeIcon, ReceiptIcon, ShieldIcon, TruckIcon } from "./ui/icons";

const icons = [HomeIcon, BoxIcon, ReceiptIcon, TruckIcon, ChartIcon];

export function Shell({ title, links, children }: { title: string; links: { href: string; label: string }[]; children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
      <header className="topbar">
        <div className="shell-container topbar-inner">
          <Link href="/" className="brand" aria-label="JIT فلسطين، الصفحة الرئيسية">
            <span className="brand-mark" aria-hidden="true"><span>J</span></span>
            <span><strong>JIT فلسطين</strong><small>تجارة أسرع. نمو أوضح.</small></span>
          </Link>
          <div className="topbar-actions">
            <span className="trust-chip"><ShieldIcon width={16}/><span>اتصال آمن</span></span>
            <LogoutButton />
          </div>
        </div>
        <div className="shell-container workspace-row">
          <div><p className="eyebrow">مساحة العمل</p><h1>{title}</h1></div>
          <span className="status-dot"><i/> النظام يعمل</span>
        </div>
        <nav className="shell-container main-nav" aria-label="التنقل الرئيسي">
          {links.map((link, index) => {
            const Icon = icons[index % icons.length];
            return <Link key={link.href} href={link.href}><Icon/><span>{link.label}</span></Link>;
          })}
        </nav>
      </header>
      <main id="main-content" className="shell-container page-content" tabIndex={-1}>{children}</main>
      <footer className="app-footer shell-container"><span>JIT فلسطين</span><span>تشغيل موثوق للتجارة اليومية</span></footer>
    </div>
  );
}
