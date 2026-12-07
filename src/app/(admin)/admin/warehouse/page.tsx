import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function WarehouseDashboard() {
  const [warehouses, products, movements] = await Promise.all([
    prisma.warehouse.findMany({
      where: { status: "ACTIVE" },
      include: { locations: { where: { isActive: true } }, balances: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      include: { stockBalances: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.stockMovement.findMany({
      include: { product: true, warehouse: true, location: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const totalAvailable = products.reduce((sum, product) => sum + product.stockBalances.filter(b => b.bucket === "AVAILABLE").reduce((n, b) => n + b.quantity, 0), 0);
  const totalReserved = products.reduce((sum, product) => sum + product.stockBalances.filter(b => b.bucket === "RESERVED").reduce((n, b) => n + b.quantity, 0), 0);
  const lowStock = products.filter(product => product.stockBalances.filter(b => b.bucket === "AVAILABLE").reduce((n, b) => n + b.quantity, 0) <= 10);

  return <main className="warehouse-page">
    <header className="warehouse-hero">
      <div><p className="eyebrow">مركز عمليات المستودعات</p><h2>المخزون تحت السيطرة، من الاستلام حتى التسليم</h2><p>رصيد لحظي موثق بالحركات، وحجز منفصل للطلبات، ومراقبة للمرتجعات والتالف.</p></div>
      <div className="warehouse-health"><strong>{warehouses.length}</strong><span>مستودعات فعالة</span><strong>{products.length}</strong><span>أصناف نشطة</span></div>
    </header>

    <section className="grid-auto" aria-label="مؤشرات المخزون">
      <article className="metric"><span className="metric-label">المتاح للبيع</span><strong className="metric-value">{totalAvailable.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">المحجوز للطلبات</span><strong className="metric-value">{totalReserved.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">أصناف منخفضة المخزون</span><strong className="metric-value">{lowStock.length.toLocaleString("ar")}</strong></article>
      <article className="metric"><span className="metric-label">حركات حديثة</span><strong className="metric-value">{movements.length.toLocaleString("ar")}</strong></article>
    </section>

    <section className="warehouse-grid">
      <article className="card">
        <div className="section-header"><div><h2>المستودعات</h2><p>المواقع والأرصدة الفعلية لكل مركز.</p></div></div>
        <div className="warehouse-list">{warehouses.map(w => {
          const onHand = w.balances.reduce((sum, b) => sum + b.quantity, 0);
          return <div key={w.id} className="warehouse-row"><div><strong>{w.name}</strong><small>{w.city} · {w.code}</small></div><div><strong>{onHand.toLocaleString("ar")}</strong><small>{w.locations.length} مواقع فعالة</small></div></div>;
        })}{warehouses.length === 0 && <p className="text-muted">لم يُنشأ مستودع بعد.</p>}</div>
      </article>

      <article className="card">
        <div className="section-header"><div><h2>تنبيهات إعادة التوريد</h2><p>أصناف متاحة بكمية 10 أو أقل.</p></div></div>
        <div className="warehouse-list">{lowStock.slice(0, 10).map(p => {
          const qty = p.stockBalances.filter(b => b.bucket === "AVAILABLE").reduce((n, b) => n + b.quantity, 0);
          return <div key={p.id} className="warehouse-row"><div><strong>{p.name}</strong><small>{p.sku}</small></div><span className={qty === 0 ? "badge badge-danger" : "badge badge-warning"}>{qty.toLocaleString("ar")}</span></div>;
        })}{lowStock.length === 0 && <p className="text-muted">لا توجد تنبيهات حاليًا.</p>}</div>
      </article>
    </section>

    <section className="card">
      <div className="section-header"><div><h2>آخر حركات المخزون</h2><p>أثر تدقيق للحركات المنشورة.</p></div></div>
      <div className="warehouse-table"><div className="warehouse-table-head"><span>المنتج</span><span>المستودع والموقع</span><span>الحركة</span><span>الكمية</span><span>الرصيد</span></div>{movements.map(m => <div key={m.id} className="warehouse-table-row"><strong>{m.product.name}<small>{m.product.sku}</small></strong><span>{m.warehouse.name}<small>{m.location.code}</small></span><span>{m.type}</span><b>{m.quantity.toLocaleString("ar")}</b><span>{m.balanceBefore.toLocaleString("ar")} ← {m.balanceAfter.toLocaleString("ar")}</span></div>)}</div>
    </section>
  </main>;
}
