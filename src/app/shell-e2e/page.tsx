import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";

const links = [
  { href: "/shell-e2e", label: "لوحة التشغيل الرئيسية" },
  { href: "/shell-e2e/catalog", label: "كتالوج المنتجات والعروض اليومية" },
  { href: "/shell-e2e/orders", label: "الطلبات وحالات التسليم" },
  { href: "/shell-e2e/reports", label: "التقارير والتحليلات التشغيلية" },
];

export default function ShellE2EPage() {
  if (process.env.PLAYWRIGHT_E2E !== "1") notFound();
  return <Shell title="اختبار الواجهة الاحترافية" links={links}>
    <section className="card"><h2>محتوى اختبار متجاوب</h2><p>تتحقق هذه الصفحة من سلوك الغلاف والتنقل على أحجام الهاتف.</p></section>
  </Shell>;
}
