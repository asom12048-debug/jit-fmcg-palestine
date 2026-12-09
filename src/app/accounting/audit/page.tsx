import Link from "next/link";
import { auditActionLabel, auditAlertLabel, auditBalanceLabel, loadAccountingAudit, type AuditParams } from "@/lib/accounting-audit";
import { nis } from "@/lib/money";
import "@/components/admin-shop-operations.css";

const path = "/accounting/audit";
const time = new Intl.DateTimeFormat("ar-PS", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" });
const count = new Intl.NumberFormat("ar-PS");
export default async function AccountingAuditPage({ searchParams }: { searchParams: Promise<AuditParams> }) {
 const { rows, hasNext, page, action, q, from, to, isAdmin, invalidRange, alertCount } = await loadAccountingAudit(await searchParams);
 const applied = { action, q, from, to };
 const pageLink = (index: number) => `${path}?${new URLSearchParams({ ...applied, page: String(index) })}`;
 const exportHref = `/api/accountant/audit-export?${new URLSearchParams(applied)}`;
 return <section className="shop-ops" dir="rtl">
  <header><h1>سجل التدقيق المالي</h1><p>{isAdmin ? "يعرض الحركات الناجحة التي سجّلها المحاسبون أو الأدمن." : "يعرض الحركات الناجحة التي سجّلتها بحسابك."} للقراءة فقط، ويبدأ من تفعيل الميزة.</p></header>
  <form className="card shop-ops-filters" method="get" action={path} key={`${action}:${q}:${from}:${to}:${invalidRange}`}>
   <label>نوع العملية<select name="action" defaultValue={action}><option value="">الكل</option><option value="RECEIVABLE_PAYMENT">تسجيل دفعة ذمة</option><option value="SHIFT_SETTLED">تسوية وردية</option></select></label>
   <label>{isAdmin ? "المرجع أو اسم المسجّل" : "رقم الطلب أو مرجع الحركة"}<input name="q" type="search" maxLength={100} defaultValue={q}/></label>
   <label>من تاريخ (UTC)<input name="from" type="date" defaultValue={from} max={to || undefined}/></label>
   <label>إلى تاريخ شامل (UTC)<input name="to" type="date" defaultValue={to} min={from || undefined}/></label>
   <button type="submit" className="btn btn-primary">عرض النتائج</button><Link className="btn btn-secondary" href={path}>مسح الفلاتر</Link>
  </form>
  {invalidRange ? <p className="card" role="alert">تحقّق من التواريخ: تاريخ البداية لازم يكون قبل تاريخ النهاية أو نفسه.</p> : <>
  {alertCount > 0n && <div className="card" role="status"><strong>تنبيه: {count.format(alertCount)} حركة تحتاج مراجعة ضمن الفلاتر المطبّقة.</strong><p>راجع عمود التنبيه لمعرفة السبب. بعض الحركات قد تكون في صفحات أخرى. التنبيه لا يغيّر أي قيد مالي.</p></div>}
  <div className="shop-ops-actions"><a className="btn btn-secondary" href={exportHref}>تصدير سجل التدقيق (CSV)</a><span>يشمل كل الصفحات حسب الفلاتر المطبّقة، حتى ٥٬٠٠٠ حركة.</span></div>
  <section className="card shop-ops-table">{rows.length ? <table><caption>التغييرات المالية المسجّلة</caption><thead><tr><th scope="col">وقت التسجيل (UTC)</th><th scope="col">العملية والمرجع</th><th scope="col">سجّلها</th><th scope="col">مبلغ الحركة</th><th scope="col">الرصيد المقارَن</th><th scope="col">قبل</th><th scope="col">بعد</th><th scope="col">الفرق (بعد ناقص قبل)</th><th scope="col">التنبيه</th></tr></thead><tbody>{rows.map(row => {
   const payment = row.action === "RECEIVABLE_PAYMENT";
   return <tr key={`${row.action}:${row.movementId}`}><td><time dateTime={row.createdAt.toISOString()}>{time.format(row.createdAt)}</time></td><th scope="row"><Link prefetch={false} href={`/accounting/${payment ? "receivables" : "shifts"}/${encodeURIComponent(row.resourceId)}`}>{auditActionLabel(row.action)}<small><bdi>{row.resourceId}</bdi></small></Link><small><bdi>{row.reference ?? row.movementId}</bdi></small></th><td>{row.actor}<small>{row.actorRole === "ADMIN" ? "أدمن" : "محاسب"}</small></td><td><bdi>{nis(row.amount)}</bdi></td><td>{auditBalanceLabel(row.action)}</td><td><bdi>{nis(row.beforeAmount)}</bdi></td><td><bdi>{nis(row.afterAmount)}</bdi></td><td><strong><bdi>{nis(row.changeAmount)}</bdi></strong></td><td>{row.alertReason ? <><strong className="badge badge-warning">تحتاج مراجعة</strong><small>{auditAlertLabel(row.alertReason)}</small></> : "لا تنبيه"}</td></tr>;
  })}</tbody></table> : <p>ما في تغييرات مطابقة.</p>}</section>
  <nav aria-label="صفحات سجل التدقيق" className="shop-ops-actions">{page > 1 && <Link href={pageLink(page - 1)}>السابق</Link>}<span>صفحة {page}</span>{hasNext && <Link href={pageLink(page + 1)}>التالي</Link>}</nav>
  </>}
 </section>;
}
