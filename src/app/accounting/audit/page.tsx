import Link from "next/link";
import { loadAccountingAudit, type AuditParams } from "@/lib/accounting-audit";
import { nis } from "@/lib/money";
import { formatDate } from "@/lib/presentation";
import "@/components/admin-shop-operations.css";

const path = "/accounting/audit";
export default async function AccountingAuditPage({ searchParams }: { searchParams: Promise<AuditParams> }) {
 const { rows, hasNext, page, action, q, isAdmin } = await loadAccountingAudit(await searchParams);
 const pageLink = (index: number) => `${path}?${new URLSearchParams({ action, q, page: String(index) })}`;
 return <section className="shop-ops" dir="rtl">
  <header><h1>سجل التدقيق المالي</h1><p>{isAdmin ? "يعرض الحركات الناجحة التي سجّلها المحاسبون أو الأدمن." : "يعرض الحركات الناجحة التي سجّلتها بحسابك."} للقراءة فقط، ويبدأ من تفعيل الميزة.</p></header>
  <form className="card shop-ops-filters" method="get" action={path} key={`${action}:${q}`}>
   <label>نوع العملية<select name="action" defaultValue={action}><option value="">الكل</option><option value="RECEIVABLE_PAYMENT">تسجيل دفعة ذمة</option><option value="SHIFT_SETTLED">تسوية وردية</option></select></label>
   <label>{isAdmin ? "المرجع أو اسم المسجّل" : "رقم الطلب أو مرجع الحركة"}<input name="q" type="search" maxLength={100} defaultValue={q}/></label>
   <button type="submit" className="btn btn-primary">عرض النتائج</button><Link className="btn btn-secondary" href={path}>مسح الفلاتر</Link>
  </form>
  <section className="card shop-ops-table">{rows.length ? <table><caption>التغييرات المالية المسجّلة</caption><thead><tr><th scope="col">وقت التسجيل</th><th scope="col">العملية والمرجع</th><th scope="col">سجّلها</th><th scope="col">المبلغ</th><th scope="col">قبل</th><th scope="col">بعد</th></tr></thead><tbody>{rows.map(row => {
   const payment = row.action === "RECEIVABLE_PAYMENT";
   return <tr key={`${row.action}:${row.movementId}`}><td>{formatDate(row.createdAt)}</td><th scope="row"><Link prefetch={false} href={`/accounting/${payment ? "receivables" : "shifts"}/${encodeURIComponent(row.resourceId)}`}>{payment ? "تسجيل دفعة ذمة" : "تسوية وردية"}<small><bdi>{row.resourceId}</bdi></small></Link><small><bdi>{row.reference ?? row.movementId}</bdi></small></th><td>{row.actor}<small>{row.actorRole === "ADMIN" ? "أدمن" : "محاسب"}</small></td><td><bdi>{nis(row.amount)}</bdi></td><td>{payment ? "متبقي الذمة" : "نقد الوردية"}<small><bdi>{nis(row.beforeAmount)}</bdi></small></td><td><bdi>{nis(row.afterAmount)}</bdi></td></tr>;
  })}</tbody></table> : <p>ما في تغييرات مطابقة.</p>}</section>
  <nav aria-label="صفحات سجل التدقيق" className="shop-ops-actions">{page > 1 && <Link href={pageLink(page - 1)}>السابق</Link>}<span>صفحة {page}</span>{hasNext && <Link href={pageLink(page + 1)}>التالي</Link>}</nav>
 </section>;
}
