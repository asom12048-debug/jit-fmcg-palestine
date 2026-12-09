import Link from "next/link";
import { CatalogImage } from "@/components/catalog-product-media";
import { loadFieldShopDashboard, type ShopDashboardParams } from "@/lib/field-shop-dashboard";
import { formatDate } from "@/lib/presentation";
import "./field-shop-dashboard.css";

export async function FieldShopDashboard({ audience, params }: { audience: "admin" | "agent"; params: ShopDashboardParams }) {
 const data = await loadFieldShopDashboard(audience, params);
 const admin = audience === "admin";
 const title = admin ? "متابعة محلات المندوبين" : "محلاتي";
 if (!data) return <section className="card"><h1>{title}</h1><p>صلاحية متابعة المحلات غير مفعّلة لحسابك.</p></section>;
 const { filters, agents, shops, hasNext } = data;
 const root = admin ? "/admin/field-shops" : "/driver/shops/tracking";
 const filterQuery = { ...(filters.agent ? { agent: filters.agent } : {}), ...(filters.q ? { q: filters.q } : {}), ...(filters.status ? { status: filters.status } : {}) };
 const pageLink = (page: number) => `${root}?${new URLSearchParams({ ...filterQuery, page: String(page) })}`;
 const reportHref = `/api/field-shops/export?${new URLSearchParams({ ...filterQuery, audience })}`;
 const unknownAgent = filters.agent && !agents.some(agent => agent.id === filters.agent);
 return <section className="admin-list-page field-shop-dashboard" aria-labelledby="field-shop-title">
  <header className="section-header"><div><h1 id="field-shop-title">{title}</h1><p>{admin ? "اختَر مندوبًا لمتابعة المحلات المسجّلة باسمه وحالة تفعيلها." : "تابع المحلات التي سجّلتها وحالة تفعيل كل محل."}</p></div><Link className="btn btn-secondary" href={admin ? "/admin/shop-enrollment" : "/driver/shops"}>{admin ? "التسجيل والبونص" : "إضافة محل"}</Link></header>
  <form className="card field-shop-filters" method="get" action={root} key={`${filters.agent}:${filters.status}:${filters.q}`}>
   {admin && <label>المندوب<select name="agent" defaultValue={filters.agent}><option value="">كل المندوبين</option>{unknownAgent && <option value={filters.agent}>مندوب غير موجود</option>}{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}{agent.enabled ? "" : " (صلاحية موقوفة)"}</option>)}</select></label>}
   <label>بحث عن محل<input name="q" type="search" maxLength={120} defaultValue={filters.q} placeholder="اسم المحل أو المدينة أو الحي" /></label>
   <label>حالة التفعيل<select name="status" defaultValue={filters.status}><option value="">كل الحالات</option><option value="active">مفعّل</option><option value="pending">بانتظار التفعيل</option></select></label>
   <button type="submit" className="btn btn-primary">عرض النتائج</button><Link className="btn btn-secondary" href={root}>مسح الفلاتر</Link>
  </form>
  <div className="field-shop-pages"><a className="btn btn-secondary" href={reportHref}>تصدير التقرير (CSV)</a><span>يشمل كل الصفحات حسب الفلاتر المطبّقة.</span></div>
  {shops.length === 0 ? <p className="card">ما في محلات مطابقة لهالفلاتر.</p> : <div className="field-shop-grid">{shops.map(shop => <article className="card field-shop-entry" key={shop.storeId}>
   <h2>{admin ? <Link prefetch={false} href={`/admin/field-shops/${encodeURIComponent(shop.storeId)}`}>{shop.shopName}</Link> : shop.shopName}</h2><p><span className={`badge ${shop.activatedAt ? "badge-success" : "badge-info"}`}>{shop.activatedAt ? "مفعّل" : "بانتظار التفعيل"}</span></p>
   {admin && <p>المندوب: {shop.agentName}</p>}
   <p>{[shop.city, shop.zone, shop.address].filter(Boolean).join("، ")}</p>
   <p>تاريخ التسجيل: <time dateTime={shop.createdAt.toISOString()}>{formatDate(shop.createdAt)}</time></p>
   {admin && <CatalogImage src={`/api/field-shop-photo/${encodeURIComponent(shop.storeId)}`} alt={`واجهة ${shop.shopName}`} width={260} height={150} />}
   <div className="field-shop-pages">{admin && <Link className="btn btn-primary" prefetch={false} href={`/admin/field-shops/${encodeURIComponent(shop.storeId)}`}>تفاصيل المحل والطلبات</Link>}
   {shop.latitude !== null && shop.longitude !== null && <a className="btn btn-secondary" href={`https://<scrubbed-url-domain>/maps/dir/?$%7Bnew URLSearchParams({ api: "1", destination: `${shop.latitude},${shop.longitude}` })}`} target="_blank" rel="noreferrer">افتح موقع المحل</a>}</div>
  </article>)}</div>}
  <nav aria-label="صفحات نتائج المحلات" className="field-shop-pages">{filters.page > 1 && <Link className="btn btn-secondary" href={pageLink(filters.page - 1)}>السابق</Link>}<span>صفحة {filters.page}</span>{hasNext && <Link className="btn btn-secondary" href={pageLink(filters.page + 1)}>التالي</Link>}</nav>
 </section>;
}
