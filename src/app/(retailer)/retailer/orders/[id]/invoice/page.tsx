import Link from "next/link";
import { notFound } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { formatDate, orderStatusLabel } from "@/lib/presentation";
import { PrintOrderButton } from "@/components/print-order-button";
import "./print.css";

type Snapshot = { orderItemId: string; name: string; sku: string; brand: string | null; unitSize: string };

export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(["RETAILER"]);
  const { id } = await params;
  const order = await prisma.order.findFirst({ where: { id, retailer: { ownerId: session.user.id } }, include: { retailer: { select: { shopName: true } }, items: { include: { product: { select: { sku: true } } }, orderBy: { id: "asc" } } } });
  if (!order) notFound();
  const rows = order.items.length ? await prisma.$queryRaw<Snapshot[]>(Prisma.sql`SELECT "orderItemId", "name", "sku", "brand", "unitSize" FROM "OrderItemPrintSnapshot" WHERE "orderItemId" IN (${Prisma.join(order.items.map(item => item.id))})`) : [];
  const snapshots = new Map(rows.map(row => [row.orderItemId, row]));
  return <section className="card printable-order" dir="rtl">
    <div className="invoice-controls"><Link href={`/retailer/orders/${order.id}`}>العودة إلى الطلب</Link><PrintOrderButton /></div>
    <h1>بيان توريد</h1><p>طلب <bdi>{order.id}</bdi> · {formatDate(order.createdAt)}</p><p>المشتري: {order.retailer.shopName} · {orderStatusLabel(order.status)}</p>
    <table><thead><tr><th scope="col">الصنف</th><th scope="col">كمية الطلب</th><th scope="col">السعر الصافي</th><th scope="col">الإجمالي</th></tr></thead><tbody>{order.items.map(item => { const product = snapshots.get(item.id); return <tr key={item.id}><td>{product ? [product.name, product.brand, product.unitSize, product.sku].filter(Boolean).join(" · ") : `صنف قديم (${item.product.sku})، لا تتوفر تسمية محفوظة`}</td><td>{item.quantity}</td><td>{nis(item.unitNetPrice)}</td><td>{nis(item.unitNetPrice.mul(item.quantity))}</td></tr>; })}</tbody></table>
    <dl><dt>الإجمالي قبل الخصم</dt><dd>{nis(order.subtotalAmount.add(order.totalDiscountSaved))}</dd><dt>التوفير</dt><dd>{nis(order.totalDiscountSaved)}</dd><dt>رصيد مستخدم</dt><dd>{nis(order.redeemedCashback)}</dd><dt>المبلغ عند التسليم</dt><dd>{nis(order.finalPayableCod)}</dd></dl>
    <p>بيان طلب، وليس فاتورة ضريبية أو إثبات دفع.</p>
  </section>;
}
