import { Deliver } from "@/components/driver-actions";
import { requireRole } from "@/lib/authorize";
import { nis } from "@/lib/money";
import { orderStatusLabel, statusTone, formatDate } from "@/lib/presentation";
import { prisma } from "@/lib/prisma";

export default async function DriverPage() {
  const session = await requireRole(["DRIVER"]);
  const shift = await prisma.driverShift.findFirst({
    where: { driverId: session.user.id, status: "OPEN" },
    include: { orders: { include: { retailer: true } } },
    orderBy: { openedAt: "desc" },
  });

  if (!shift) {
    return (
      <section className="driver-empty">
        <span aria-hidden="true">✓</span>
        <p className="eyebrow">حالة الوردية</p>
        <h2>لا توجد وردية مفتوحة</h2>
        <p>لا توجد عهدة أو طلبات نشطة مرتبطة بحسابك الآن. ستظهر تفاصيل الوردية هنا بمجرد فتحها وتعيين الطلبات.</p>
      </section>
    );
  }

  const cashInHand = Number(shift.currentCashInHand);
  const cashWarning = cashInHand > 15000;
  const readyOrders = shift.orders.filter((order) => order.status === "LOADED_ON_VEHICLE");
  const completedOrders = shift.orders.filter((order) => order.status === "DELIVERED_PAID");

  return (
    <div className="driver-dashboard">
      <section className="driver-shift-hero">
        <div>
          <p className="eyebrow">وردية نشطة</p>
          <h2>مسار التسليم اليومي</h2>
          <p>فُتحت الوردية في {formatDate(shift.openedAt)}. نفّذ الطلبات المحمّلة ووثّق التحصيل فور إتمام كل تسليم.</p>
        </div>
        <div className="driver-shift-counts" aria-label="ملخص الطلبات">
          <div><span>جاهزة للتسليم</span><strong>{readyOrders.length}</strong></div>
          <div><span>مكتملة</span><strong>{completedOrders.length}</strong></div>
          <div><span>الإجمالي</span><strong>{shift.orders.length}</strong></div>
        </div>
      </section>

      {cashWarning && (
        <div className="driver-alert" role="alert">
          <strong>تنبيه حيازة نقدية مرتفعة</strong>
          <span>الرصيد النقدي في اليد تجاوز الحد التشغيلي المحدد. راجع إجراء الإيداع المعتمد قبل متابعة تحصيلات إضافية.</span>
        </div>
      )}

      <section className="driver-money-grid" aria-label="ملخص العهدة النقدية">
        <article><span>قيمة الحمولة</span><strong>{nis(shift.totalLoadedValue)}</strong><small>إجمالي ما بدأ ضمن العهدة</small></article>
        <article><span>المحصّل</span><strong>{nis(shift.totalCollectedCash)}</strong><small>تحصيلات موثقة في الوردية</small></article>
        <article><span>الإيداعات</span><strong>{nis(shift.totalAtmDeposits)}</strong><small>مبالغ تم إيداعها وتسجيلها</small></article>
        <article className={cashWarning ? "danger" : "success"}><span>النقد في اليد</span><strong>{nis(shift.currentCashInHand)}</strong><small>المبلغ المتوقع ضمن عهدتك الآن</small></article>
      </section>

      <section>
        <div className="section-header">
          <div><p className="eyebrow">قائمة التنفيذ</p><h2>طلبات الوردية</h2><p>ابدأ بالطلبات الجاهزة للتسليم، ثم راجع الحالات المكتملة أو المؤجلة.</p></div>
          <span className="badge badge-info">{readyOrders.length} بانتظار التنفيذ</span>
        </div>

        {shift.orders.length === 0 ? (
          <div className="empty-state">لم تُعيّن طلبات لهذه الوردية حتى الآن.</div>
        ) : (
          <div className="driver-order-list">
            {shift.orders.map((order, index) => (
              <article className="driver-order-card" key={order.id}>
                <div className="driver-order-priority" aria-label={`ترتيب التوقف ${index + 1}`}>{index + 1}</div>
                <div className="driver-order-main">
                  <div className="driver-order-heading">
                    <div><p className="eyebrow">نقطة تسليم</p><h3>{order.retailer.shopName}</h3></div>
                    <span className={`badge ${statusTone(order.status)}`}>{orderStatusLabel(order.status)}</span>
                  </div>
                  <div className="driver-order-meta">
                    <span><small>المنطقة</small><strong>{order.retailer.city}، {order.retailer.zone}</strong></span>
                    <span><small>المبلغ المطلوب</small><strong>{nis(order.finalPayableCod)}</strong></span>
                  </div>
                </div>
                <div className="driver-order-action">
                  {order.status === "LOADED_ON_VEHICLE" ? (
                    <Deliver orderId={order.id} amount={order.finalPayableCod.toString()} />
                  ) : (
                    <span className="driver-action-note">لا يوجد إجراء مطلوب لهذه الحالة</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
