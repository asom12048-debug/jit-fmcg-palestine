import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { orderStatusLabel } from "@/lib/presentation";
import { readHasadOrderNotice } from "@/lib/hasad-account-actions";

export default async function NotificationsPage() {
  const { user } = await requireRole(["RETAILER"]);
  const [orders, seen] = await Promise.all([
    prisma.order.findMany({ where: { retailer: { ownerId: user.id } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, select: { id: true, status: true } }),
    prisma.$queryRaw<{ orderId: string; status: string }[]>`SELECT "orderId", "status" FROM "HasadOrderRead" WHERE "ownerId" = ${user.id}`,
  ]);
  const byOrder = new Map(seen.map(row => [row.orderId, row.status]));
  return <section className="card hasad-sheet"><h1>الإشعارات</h1><p>آخر حالات طلبات حسابك. تتحدّث القائمة عند فتح الصفحة أو تحديثها.</p>{orders.length === 0 ? <p>ما في إشعارات طلبات بعد.</p> : <ul>{orders.map(order => {
    const unread = byOrder.get(order.id) !== order.status;
    return <li key={order.id}><p><Link href={`/retailer/orders/${encodeURIComponent(order.id)}`}>طلب <bdi>{order.id.slice(-8).toUpperCase()}</bdi></Link> · {orderStatusLabel(order.status)}{unread ? " · غير مقروء" : ""}</p>{unread && <form action={readHasadOrderNotice}><input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="status" value={order.status} /><button className="btn btn-secondary" type="submit">تحديد كمقروء</button></form>}</li>;
  })}</ul>}</section>;
}
