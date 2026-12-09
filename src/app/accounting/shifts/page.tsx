import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { formatDate, shiftStatusLabel } from "@/lib/presentation";
import { financePage } from "@/lib/accounting-report";
import { ShiftSettlementForm } from "@/components/shift-settlement-form";
import "@/components/admin-shop-operations.css";

export default async function AccountingShifts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
 await requireRole(["ADMIN", "ACCOUNTANT"]);
 const params = await searchParams;
 const closed = params.status === "closed", page = financePage(params.page);
 const rows = await prisma.driverShift.findMany({ where: { status: closed ? "ZEROED_OUT" : "OPEN" }, orderBy: [{ openedAt: "desc" }, { id: "desc" }], take: 26, skip: (page - 1) * 25, select: { id: true, status: true, openedAt: true, closedAt: true, driver: { select: { name: true } }, totalCollectedCash: true, totalAtmDeposits: true, currentCashInHand: true, cashHandedToAccountant: true, varianceAmount: true, _count: { select: { alerts: { where: { isResolved: false } } } } } });
 const link = (index: number) => `/accounting/shifts?status=${closed ? "closed" : "open"}&page=${index}`;
 return <section className="shop-ops" dir="rtl"><h1>تسوية الورديات</h1><p>راجع سجل الحركات قبل التسوية. سجّل المبلغ فقط بعد استلام النقد. إذا ما طابق المبلغ المتوقع، الوردية ما بتنغلق.</p>
  <nav className="shop-ops-actions" aria-label="حالة الورديات"><Link href="/accounting/shifts" aria-current={!closed ? "page" : undefined} className="btn btn-secondary">مفتوحة</Link><Link href="/accounting/shifts?status=closed" aria-current={closed ? "page" : undefined} className="btn btn-secondary">مسوّاة</Link></nav>
  {!rows.length && <p className="card">لا توجد ورديات مطابقة.</p>}
  {rows.slice(0, 25).map(row => <article className="card" key={row.id}><header className="section-header"><div><h2>{row.driver.name}</h2><p>{shiftStatusLabel(row.status)} · {formatDate(row.openedAt)}{row.closedAt ? ` · أغلقت ${formatDate(row.closedAt)}` : ""}</p></div><Link className="btn btn-secondary" prefetch={false} href={`/accounting/shifts/${encodeURIComponent(row.id)}`}>سجل الحركات</Link></header><p>مرجع الوردية: <bdi>{row.id}</bdi></p><dl className="shop-ops-meta">
   <div><dt>النقد المحصّل في الوردية</dt><dd><bdi>{nis(row.totalCollectedCash)}</bdi></dd></div><div><dt>الإيداعات</dt><dd><bdi>{nis(row.totalAtmDeposits)}</bdi></dd></div>
   <div><dt>{closed ? "المبلغ المسلّم للمحاسب" : "النقد المتوقع في اليد"}</dt><dd><bdi>{nis(closed ? row.cashHandedToAccountant : row.currentCashInHand)}</bdi></dd></div><div><dt>{closed ? "الفرق المسجّل" : "تنبيهات مفتوحة"}</dt><dd>{closed ? <bdi>{nis(row.varianceAmount)}</bdi> : row._count.alerts}</dd></div>
  </dl>{!closed && <ShiftSettlementForm shiftId={row.id} />}</article>)}
  <nav className="shop-ops-actions" aria-label="صفحات الورديات">{page > 1 && <Link href={link(page - 1)}>السابق</Link>}<span>صفحة {page}</span>{rows.length > 25 && <Link href={link(page + 1)}>التالي</Link>}</nav>
 </section>;
}
