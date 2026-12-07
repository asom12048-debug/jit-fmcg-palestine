import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { ReportActions } from "@/components/warehouse/report-actions";

export const dynamic = "force-dynamic";

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hebron" }).format(new Date());
  const parsed = new Date(`${value}T00:00:00+02:00`);
  return Number.isNaN(parsed.getTime()) ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hebron" }).format(new Date()) : value;
}

const paymentLabels = { CASH: "نقدًا", BANK_TRANSFER: "تحويل بنكي", CREDIT: "آجل معتمد" } as const;

export default async function DeliveryProofReport({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const date = validDate(params.date);
  const start = new Date(`${date}T00:00:00+02:00`);
  const end = new Date(`${date}T00:00:00+02:00`); end.setDate(end.getDate() + 1);
  const stops = await prisma.deliveryStop.findMany({
    where: { deliveredAt: { gte: start, lt: end }, status: { in: ["DELIVERED", "PARTIALLY_DELIVERED"] } },
    include: {
      run: { include: { driver: true, warehouse: true } },
      order: { include: { retailer: true } },
      deliveredItems: { include: { product: true } },
    },
    orderBy: { deliveredAt: "asc" },
  });
  const collected = stops.reduce((sum, stop) => sum + Number(stop.amountCollected), 0);
  const quantity = stops.reduce((sum, stop) => sum + stop.deliveredItems.reduce((n, item) => n + item.deliveredQuantity, 0), 0);
  const completeProofs = stops.filter(stop => stop.signatureData && stop.proofImageUrl).length;

  return <main className="warehouse-page delivery-report">
    <header className="report-header">
      <div><p className="eyebrow">تقرير رقابي يومي</p><h2>إثباتات التسليم</h2><p>التاريخ التشغيلي: {new Intl.DateTimeFormat("ar-PS", { dateStyle: "full", timeZone: "Asia/Hebron" }).format(start)}</p></div>
      <div className="report-brand"><strong>JIT FMCG Palestine</strong><small>سجل التوقيع والصورة والتحصيل</small></div>
    </header>
    <section className="report-toolbar no-print">
      <form><label htmlFor="report-date">اختر تاريخ التقرير</label><div><input id="report-date" name="date" type="date" defaultValue={date}/><button className="btn btn-secondary">عرض</button></div></form><ReportActions />
    </section>
    <section className="grid-auto report-metrics">
      <article className="metric"><span className="metric-label">عمليات التسليم</span><strong className="metric-value">{stops.length.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">إثبات كامل</span><strong className="metric-value">{completeProofs.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">الوحدات المسلمة</span><strong className="metric-value">{quantity.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">المبلغ المحصل</span><strong className="metric-value">{nis(collected)}</strong></article>
    </section>
    <section className="proof-report-list">
      {stops.map(stop => <article className="proof-report-card" key={stop.id}>
        <header><div><span className="badge badge-success">{stop.status === "DELIVERED" ? "تسليم كامل" : "تسليم جزئي"}</span><h3>{stop.order.retailer.shopName}</h3><small>{stop.order.retailer.city} - {stop.order.retailer.zone} · طلب {stop.orderId.slice(-8)}</small></div><div className="proof-time"><strong>{stop.deliveredAt ? new Intl.DateTimeFormat("ar-PS", { timeStyle: "short", timeZone: "Asia/Hebron" }).format(stop.deliveredAt) : "-"}</strong><small>{stop.run.number}</small></div></header>
        <div className="proof-report-meta"><div><span>المستلم</span><strong>{stop.recipientName || "غير مسجل"}</strong></div><div><span>السائق</span><strong>{stop.run.driver.name}</strong></div><div><span>المستودع</span><strong>{stop.run.warehouse.name}</strong></div><div><span>الدفع</span><strong>{stop.paymentMethod ? paymentLabels[stop.paymentMethod] : "غير مسجل"} · {nis(stop.amountCollected)}</strong></div></div>
        <div className="proof-report-items"><div className="proof-items-table"><div className="proof-items-head"><span>الصنف</span><span>محمّل</span><span>مسلّم</span><span>مرتجع</span><span>تالف</span></div>{stop.deliveredItems.map(item => <div key={item.id} className="proof-items-row"><span><strong>{item.product.name}</strong><small>{item.product.sku}</small></span><b>{item.loadedQuantity.toLocaleString("ar")}</b><b>{item.deliveredQuantity.toLocaleString("ar")}</b><b>{item.returnedQuantity.toLocaleString("ar")}</b><b>{item.damagedQuantity.toLocaleString("ar")}</b></div>)}</div>
          <div className="proof-evidence"><figure><figcaption>توقيع المستلم</figcaption>{stop.signatureData ? <img src={stop.signatureData} alt={`توقيع مستلم الطلب ${stop.orderId.slice(-8)}`}/> : <div className="missing-proof">غير متوفر</div>}</figure><figure><figcaption>صورة التسليم</figcaption>{stop.proofImageUrl ? <img src={stop.proofImageUrl} alt={`صورة إثبات تسليم الطلب ${stop.orderId.slice(-8)}`}/> : <div className="missing-proof">غير متوفر</div>}</figure></div>
        </div>
      </article>)}
      {stops.length === 0 && <div className="empty-state"><h3>لا توجد إثباتات في هذا التاريخ</h3><p>اختر تاريخًا آخر أو أكمل عملية تسليم موثقة بالتوقيع والصورة.</p></div>}
    </section>
    <footer className="report-footer"><span>أُنشئ التقرير: {new Intl.DateTimeFormat("ar-PS", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Hebron" }).format(new Date())}</span><span>عدد السجلات: {stops.length.toLocaleString("ar")}</span></footer>
  </main>;
}
