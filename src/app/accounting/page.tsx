import Link from "next/link";
import { financialSales, financePaymentLabel } from "@/lib/accounting-report";
import { nis } from "@/lib/money";
import { formatDate } from "@/lib/presentation";
import "@/components/admin-shop-operations.css";

type Params = Record<string, string | string[] | undefined>;
export default async function AccountingPage({ searchParams }: { searchParams: Promise<Params> }) {
 const params = await searchParams;
 const { days, page, rows, hasNext, summary } = await financialSales(params.days, params.page);
 const link = (target: number) => `/accounting?days=${days}&page=${target}`;
 return <section className="shop-ops" dir="rtl">
  <header><h1>التقارير المالية</h1><p>الطلبات حسب وقت التسليم، والتحصيل حسب وقت تسجيل الحركة. الأرقام بالشيكل.</p></header>
  <form className="card shop-ops-filters" method="get" action="/accounting" key={days}><label>الفترة<select name="days" defaultValue={String(days)}><option value="7">آخر ٧ أيام</option><option value="30">آخر ٣٠ يومًا</option><option value="90">آخر ٩٠ يومًا</option></select></label><button type="submit" className="btn btn-primary">عرض الفترة</button></form>
  {summary && <section className="card" aria-labelledby="accounting-overview"><h2 id="accounting-overview">ملخص الفترة</h2><dl className="shop-ops-meta">
   <div><dt>إجمالي الطلبات المسلّمة</dt><dd><bdi>{nis(summary.sales)}</bdi></dd></div><div><dt>قيمة الطلبات المسلّمة والمدفوعة</dt><dd><bdi>{nis(summary.paid)}</bdi></dd></div>
   <div><dt>قيمة الطلبات المسلّمة على الحساب</dt><dd><bdi>{nis(summary.credit)}</bdi></dd></div><div><dt>النقد المسجّل من التوصيل</dt><dd><bdi>{nis(summary.cash)}</bdi></dd></div>
  </dl><p>قيمة الطلبات على الحساب ليست الرصيد المتبقّي على المحلات، ولا تُطرح الإيداعات من قيمة المبيعات.</p></section>}
  <div className="shop-ops-actions"><a className="btn btn-secondary" href={`/api/accountant/sales-export?days=${days}`}>تصدير الطلبات المسلّمة (CSV)</a><Link className="btn btn-secondary" href="/accounting/shifts">تسوية الورديات</Link></div>
  <section className="card shop-ops-table"><h2>الطلبات المسلّمة خلال الفترة</h2>{rows.length ? <table><thead><tr><th scope="col">رقم الطلب</th><th scope="col">المحل</th><th scope="col">وقت التسليم</th><th scope="col">الحالة</th><th scope="col">المبلغ النهائي</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><th scope="row"><bdi>{row.id}</bdi></th><td>{row.shop}</td><td>{formatDate(row.deliveredAt)}</td><td>{financePaymentLabel(row.payment)}</td><td><bdi>{nis(row.amount)}</bdi></td></tr>)}</tbody></table> : <p>ما في طلبات مسلّمة بهالصفحة.</p>}</section>
  <nav className="shop-ops-actions" aria-label="صفحات التقرير">{page > 1 && <Link href={link(page - 1)}>السابق</Link>}<span>صفحة {page}</span>{hasNext && <Link href={link(page + 1)}>التالي</Link>}</nav>
 </section>;
}
