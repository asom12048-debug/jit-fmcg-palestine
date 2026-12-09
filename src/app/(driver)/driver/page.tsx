import Link from "next/link";
import { Deliver } from "@/components/driver-actions";
import { DriverDeposit } from "@/components/driver-deposit";
import { requireRole } from "@/lib/authorize";
import { deliveryDirections } from "@/lib/delivery-directions";
import { loadDriverOrderGps } from "@/lib/driver-order-gps";
import { nis } from "@/lib/money";
import { orderStatusLabel, statusTone, formatDate } from "@/lib/presentation";
import { prisma } from "@/lib/prisma";

export default async function DriverPage() {
 const session = await requireRole(["DRIVER"]);
 const shift = await prisma.driverShift.findFirst({ where: { driverId: session.user.id, status: "OPEN" }, include: { orders: { include: { retailer: { select: { shopName: true, city: true, zone: true, address: true } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }, transactions: { where: { type: "ATM_DEPOSIT" }, orderBy: { createdAt: "desc" }, take: 3 } }, orderBy: { openedAt: "desc" } });
 if (!shift) return <section className="driver-empty"><span aria-hidden="true">✓</span><p className="eyebrow">حالة الوردية</p><h2>لا توجد وردية مفتوحة</h2><p>لا توجد عهدة مرتبطة بحسابك الآن.</p><Link className="btn btn-secondary" href="/driver/locations">مواقع المحلات للطلبات المعيّنة</Link></section>;
 const cashInHand = Number(shift.currentCashInHand);
 const cashWarning = cashInHand > 15000;
 const ready = shift.orders.filter(order => order.status === "LOADED_ON_VEHICLE");
 const other = shift.orders.filter(order => order.status !== "LOADED_ON_VEHICLE");
 const completed = other.filter(order => order.status === "DELIVERED_PAID" || order.status === "DELIVERED_CREDIT").length;
 const gps = new Map((ready.length ? await loadDriverOrderGps(shift.id) : []).map(row => [row.orderId, row]));

 return <div className="driver-dashboard">
  <section className="driver-shift-hero"><div><p className="eyebrow">وردية نشطة</p><h2>مسار التسليم اليومي</h2><p>بداية الوردية: {formatDate(shift.openedAt)}</p></div><div className="driver-shift-counts" aria-label="ملخص الطلبات"><div><span>جاهزة للتسليم</span><strong>{ready.length}</strong></div><div><span>مكتملة</span><strong>{completed}</strong></div><div><span>الإجمالي</span><strong>{shift.orders.length}</strong></div></div></section>
  {cashWarning && <div className="driver-alert" role="alert"><strong>تنبيه حيازة نقدية مرتفعة</strong><span>الرصيد النقدي في اليد تجاوز الحد التشغيلي المحدد. سجّل الإيداع المعتمد قبل متابعة تحصيلات إضافية.</span><a href="#driver-deposits">انتقل إلى الإيداعات</a></div>}
  <section aria-labelledby="driver-orders"><div className="section-header"><div><p className="eyebrow">قائمة التنفيذ</p><h2 id="driver-orders">طلبات الوردية</h2><p>افتح الاتجاهات من بطاقة الطلب، وأكّد التحصيل بعد التسليم.</p></div><span className="badge badge-info">{ready.length} بانتظار التنفيذ</span></div>
   {shift.orders.length === 0 ? <div className="empty-state">لم تُعيّن طلبات لهذه الوردية حتى الآن.</div> : <div className="driver-order-list">{[...ready, ...other].map((order, index) => {
    const active = order.status === "LOADED_ON_VEHICLE";
    const point = gps.get(order.id);
    const directions = point && deliveryDirections(point, { latitude: point.registeredLatitude, longitude: point.registeredLongitude });
    return <article className="driver-order-card" key={order.id}><div className="driver-order-priority" aria-hidden="true">{index + 1}</div><div className="driver-order-main"><div className="driver-order-heading"><div><p className="eyebrow">نقطة تسليم</p><h3>{order.retailer.shopName}</h3></div><span className={`badge ${statusTone(order.status)}`}>{orderStatusLabel(order.status)}</span></div><div className="driver-order-meta"><span><small>العنوان</small><strong>{[order.retailer.city, order.retailer.zone, order.retailer.address].filter(Boolean).join("، ")}</strong></span><span><small>المبلغ المطلوب</small><strong><bdi>{nis(order.finalPayableCod)}</bdi></strong></span></div></div>
     <div className="driver-order-action driver-delivery-actions">{active ? <>{directions ? <div><a className="btn btn-secondary driver-directions" href={directions.href} target="_blank" rel="noopener noreferrer" aria-label={`فتح اتجاهات التوصيل إلى ${order.retailer.shopName} في خرائط Google`}>افتح اتجاهات التوصيل</a><small>{directions.source === "registration" ? "موقع تسجيل المحل" : "الموقع المحفوظ مع الطلب"}</small></div> : <p className="driver-action-note">لا يوجد موقع GPS صالح لهذا الطلب. راجع العنوان أو تواصل مع الإدارة قبل الانطلاق.</p>}<Deliver orderId={order.id} amount={order.finalPayableCod.toString()}/></> : <span className="driver-action-note">لا يوجد إجراء مطلوب لهذه الحالة</span>}</div>
    </article>;
   })}</div>}
  </section>
  <section className="driver-money-grid" aria-label="ملخص العهدة النقدية"><article><span>قيمة الحمولة</span><strong>{nis(shift.totalLoadedValue)}</strong><small>إجمالي ما بدأ ضمن العهدة</small></article><article><span>المحصّل</span><strong>{nis(shift.totalCollectedCash)}</strong><small>تحصيلات موثقة في الوردية</small></article><article><span>الإيداعات</span><strong>{nis(shift.totalAtmDeposits)}</strong><small>مبالغ تم إيداعها وتسجيلها</small></article><article className={cashWarning ? "danger" : "success"}><span>النقد في اليد</span><strong>{nis(shift.currentCashInHand)}</strong><small>المبلغ المتوقع ضمن عهدتك الآن</small></article></section>
  <section className="driver-deposit-section" id="driver-deposits"><div className="section-header"><div><p className="eyebrow">إدارة النقد</p><h2>الإيداعات</h2><p>سجّل إيداع ATM مع رابط الإيصال ليُحدّث رصيد الوردية.</p></div><DriverDeposit shiftId={shift.id} cashInHand={cashInHand}/></div>{shift.transactions.length > 0 && <div className="driver-deposit-history">{shift.transactions.map(transaction => <article key={transaction.id}><div><strong>{nis(transaction.amount)}</strong><small>{formatDate(transaction.createdAt)}</small></div>{transaction.receiptImageUrl && <a href={transaction.receiptImageUrl} target="_blank" rel="noreferrer">عرض الإيصال</a>}</article>)}</div>}</section>
 </div>;
}
