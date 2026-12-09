import Link from "next/link";
import { listReceivables } from "@/lib/accounting-receivables";
import { nis } from "@/lib/money";
import { formatDate } from "@/lib/presentation";
import "@/components/admin-shop-operations.css";

const path = "/accounting/receivables";
const count = new Intl.NumberFormat("ar-PS");
export default async function ReceivablesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
 const params = await searchParams;
 const { rows, totals, status, q, page, hasNext, store } = await listReceivables(params.q, params.status, params.page, params.store);
 const href = (target: number, state: string = status) => `${path}?${new URLSearchParams({ q, status: state, page: String(target), ...(store ? { store } : {}) })}`;
 return <section className="shop-ops" dir="rtl">
  <header><h1>ذمم الطلبات وتسجيل الدفعات</h1><p>راجع الطلبات المسلّمة على الحساب، وسجّل الدفعات المستلمة لكل طلب. طابق أي دفعات قديمة مع إيصالاتها قبل الاعتماد على الأرصدة.</p></header>
  <section className="card"><h2>{store ? "ملخص المحل المحدد" : "ملخص السجل الكامل"}</h2><dl className="shop-ops-meta"><div><dt>المتبقي القابل للتحصيل</dt><dd><bdi>{nis(totals.remaining)}</bdi></dd></div><div><dt>الدفعات المسجّلة هنا</dt><dd><bdi>{nis(totals.paid)}</bdi></dd></div><div><dt>طلبات تحتاج مراجعة</dt><dd><Link href={href(1, "review")}>{count.format(totals.review)}</Link></dd></div></dl><p>الملخص ما بتغيّر بالبحث أو فلتر الحالة. الطلبات التي تحتاج مراجعة لا تُحتسب في المتبقي.</p></section>
  <form className="card shop-ops-filters" method="get" key={`${store}:${q}:${status}`}>
   {store && <input type="hidden" name="store" value={store}/>}
   <label>اسم المحل أو رقم الطلب<input name="q" type="search" maxLength={100} defaultValue={q}/></label>
   <label>الحالة<select name="status" defaultValue={status}><option value="open">عليها رصيد</option><option value="paid">مسدّدة</option><option value="review">تحتاج مراجعة</option></select></label>
   <button className="btn btn-primary" type="submit">عرض النتائج</button>{store && <Link className="btn btn-secondary" href={path}>عرض كل المحلات</Link>}
  </form>
  <div className="card shop-ops-table">{rows.length ? <table><caption>طلبات الآجل حسب الفلتر</caption><thead><tr><th scope="col">المحل والطلب</th><th scope="col">تاريخ التسليم</th><th scope="col">القيمة الأصلية</th><th scope="col">المدفوع</th><th scope="col">المتبقي</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><th scope="row"><Link prefetch={false} href={`/accounting/receivables/${encodeURIComponent(row.id)}`}>{row.shop}<small><bdi>{row.id}</bdi></small></Link></th><td>{row.deliveredAt ? formatDate(row.deliveredAt) : "غير مسجّل"}</td><td><bdi>{nis(row.original)}</bdi></td><td><bdi>{nis(row.paid)}</bdi></td><td>{row.eligible ? <bdi>{nis(row.remaining)}</bdi> : "يحتاج مراجعة"}</td></tr>)}</tbody></table> : <p>ما في طلبات مطابقة.</p>}</div>
  <nav aria-label="صفحات الذمم" className="shop-ops-actions">{page > 1 && <Link href={href(page - 1)}>السابق</Link>}<span>صفحة {count.format(page)}</span>{hasNext && <Link href={href(page + 1)}>التالي</Link>}</nav>
 </section>;
}
