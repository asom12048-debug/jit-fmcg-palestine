import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminOrderCorrectionForm } from "@/components/admin-order-correction-form";
import { canCorrectOrder, correctionHasLinks } from "@/lib/admin-order-correction";
import { requireRole } from "@/lib/authorize";
import { nis } from "@/lib/money";
import { formatDate, orderStatusLabel } from "@/lib/presentation";
import { prisma } from "@/lib/prisma";
import "@/components/admin-shop-operations.css";

export default async function AdminShopOrderPage({ params }: { params: Promise<{ id: string; orderId: string }> }) {
 await requireRole(["ADMIN"]);
 const { id, orderId } = await params;
 if (id.length > 160 || orderId.length > 160) notFound();
 const [scope] = await prisma.$queryRaw<{ storeId: string }[]>`SELECT "storeId" FROM "ShopFieldEnrollment" WHERE "storeId" = ${id}`;
 if (!scope) notFound();
 const order = await prisma.order.findFirst({ where: { id: orderId, retailerId: id }, include: { retailer: { select: { shopName: true } }, items: { include: { product: { select: { name: true, sku: true } } }, orderBy: { id: "asc" } } } });
 if (!order) notFound();
 const [linked, history] = await Promise.all([correctionHasLinks(prisma, orderId), prisma.$queryRaw<{ id: string; actor: string; reason: string; createdAt: Date; previous: string; updated: string }[]>`SELECT c."id", u."name" AS actor, c."reason", c."createdAt", c."before"->>'payable' AS previous, c."after"->>'payable' AS updated FROM "AdminOrderCorrection" c JOIN "User" u ON u."id" = c."actorId" WHERE c."orderId" = ${orderId} ORDER BY c."createdAt" DESC, c."id" DESC LIMIT 30`]);
 return <section className="shop-ops" dir="rtl">
  <header className="section-header"><div><p className="eyebrow">{order.retailer.shopName}</p><h1>تفاصيل الطلب</h1><p><bdi>{order.id}</bdi> · {formatDate(order.createdAt)} · {orderStatusLabel(order.status)}</p></div><Link className="btn btn-secondary" href={`/admin/field-shops/${encodeURIComponent(id)}`}>الرجوع لملف المحل</Link></header>
  <section className="card shop-ops-table"><table><caption>أصناف الطلب</caption><thead><tr><th scope="col">الصنف</th><th scope="col">الكمية</th><th scope="col">سعر الوحدة بعد الخصم</th></tr></thead><tbody>{order.items.map(item => <tr key={item.id}><th scope="row">{item.product.name}<small><bdi>{item.product.sku}</bdi></small></th><td>{item.quantity}</td><td>{nis(item.unitNetPrice)}</td></tr>)}</tbody></table><p>المبلغ النهائي: <strong>{nis(order.finalPayableCod)}</strong></p><p>ملاحظات الطلب: {order.notes || "لا توجد"}</p></section>
  {canCorrectOrder({ ...order, linked }) && order.items.length > 0 ? <AdminOrderCorrectionForm key={order.updatedAt.toISOString()} storeId={id} orderId={orderId} version={order.updatedAt.toISOString()} notes={order.notes ?? ""} items={order.items.map(item => ({ id: item.id, quantity: item.quantity, ...item.product }))} /> : <p className="card">التصحيح من هون متاح فقط للطلبات قيد الشراء قبل ربطها بالتجهيز أو التوصيل أو الكاش باك.</p>}
  <section className="card"><h2>آخر تصحيحات الطلب</h2>{history.length ? <ul>{history.map(entry => <li key={entry.id}><p>{formatDate(entry.createdAt)} · {entry.actor} · {entry.reason}</p><p>المبلغ قبل: {nis(entry.previous)} · بعد: {nis(entry.updated)}</p></li>)}</ul> : <p>ما في تصحيحات مسجّلة.</p>}</section>
 </section>;
}
