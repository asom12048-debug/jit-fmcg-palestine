import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { formatDate, orderStatusLabel } from "@/lib/presentation";

export default async function StatementsPage() {
  const session = await requireRole(["RETAILER"]);
  const orders = await prisma.order.findMany({ where: { retailer: { ownerId: session.user.id } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, select: { id: true, createdAt: true, status: true, subtotalAmount: true, redeemedCashback: true, finalPayableCod: true } });
  return <section className="card hasad-sheet" aria-labelledby="statements-title">
    <h1 id="statements-title">بيانات الطلب</h1><p>آخر بيانات الطلبات القابلة للطباعة. بيان الطلب ليس فاتورة ضريبية.</p>
    {!orders.length ? <p>ما في طلبات لعرضها بعد.</p> : <div className="hasad-table-wrap" tabIndex={0} role="region" aria-label="جدول بيانات الطلبات"><table className="hasad-table"><thead><tr><th scope="col">رقم الطلب</th><th scope="col">التاريخ</th><th scope="col">الحالة</th><th scope="col">الإجمالي بعد الخصم</th><th scope="col">الرصيد المستخدم</th><th scope="col">المبلغ عند التسليم</th><th scope="col">الإجراءات</th></tr></thead><tbody>{orders.map(order => <tr key={order.id}><th scope="row"><bdi>{order.id.slice(-8).toUpperCase()}</bdi></th><td>{formatDate(order.createdAt)}</td><td>{orderStatusLabel(order.status)}</td><td>{nis(order.subtotalAmount)}</td><td>{nis(order.redeemedCashback)}</td><td>{nis(order.finalPayableCod)}</td><td><Link href={`/retailer/orders/${order.id}/invoice`} aria-label={`عرض وطباعة الطلب ${order.id.slice(-8).toUpperCase()}`}>عرض وطباعة</Link></td></tr>)}</tbody></table></div>}
    <Link href="/retailer/orders">كل طلباتي</Link>
  </section>;
}
