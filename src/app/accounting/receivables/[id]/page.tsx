import Link from "next/link";
import { notFound } from "next/navigation";
import { receivableDetails } from "@/lib/accounting-receivables";
import { ReceivablePaymentForm } from "@/components/receivable-payment-form";
import { D, nis } from "@/lib/money";
import { formatDate } from "@/lib/presentation";
import "@/components/admin-shop-operations.css";

export default async function ReceivablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
 const { id } = await params;
 const data = await receivableDetails(id, (await searchParams).page);
 if (!data) notFound();
 const { order, payments, page, hasNext } = data;
 const href = (target: number) => `/accounting/receivables/${encodeURIComponent(id)}?page=${target}`;
 return <section className="shop-ops" dir="rtl"><header className="section-header"><div><h1>ذمة {order.shop}</h1><p>رقم الطلب: <bdi>{order.id}</bdi></p></div><Link className="btn btn-secondary" href="/accounting/receivables">رجوع للذمم</Link></header>
 <section className="card"><h2>رصيد الطلب</h2><dl className="shop-ops-meta"><div><dt>القيمة الأصلية</dt><dd><bdi>{nis(order.original)}</bdi></dd></div><div><dt>المدفوع المسجّل</dt><dd><bdi>{nis(order.paid)}</bdi></dd></div><div><dt>المتبقي</dt><dd>{order.eligible ? <bdi>{nis(order.remaining)}</bdi> : "يحتاج مراجعة"}</dd></div></dl></section>
 {order.eligible && D(order.remaining).gt(0) ? <ReceivablePaymentForm orderId={id} /> : <p className="card">{order.eligible ? "الطلب مسدّد بالكامل." : "راجع تفاصيل التسليم قبل تسجيل أي دفعة لهذا الطلب."}</p>}
 <section className="card shop-ops-table"><h2>سجل الدفعات</h2>{payments.length ? <table><thead><tr><th scope="col">وقت التسجيل</th><th scope="col">المبلغ</th><th scope="col">الطريقة</th><th scope="col">مرجع الإيصال</th><th scope="col">سجّلها</th></tr></thead><tbody>{payments.map(payment => <tr key={payment.id}><td>{formatDate(payment.createdAt)}</td><td><bdi>{nis(payment.amount)}</bdi></td><td>{payment.method === "CASH" ? "نقدًا" : "تحويل بنكي"}</td><td><bdi>{payment.reference}</bdi></td><td>{payment.actor}</td></tr>)}</tbody></table> : <p>ما في دفعات مسجّلة بهالصفحة.</p>}</section>
 <nav aria-label="صفحات سجل الدفعات" className="shop-ops-actions">{page > 1 && <Link href={href(page - 1)}>السابق</Link>}<span>صفحة {page}</span>{hasNext && <Link href={href(page + 1)}>التالي</Link>}</nav>
 </section>;
}
