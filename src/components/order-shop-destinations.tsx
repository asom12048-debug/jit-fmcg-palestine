import Link from "next/link";
import { orderShopDestinations } from "@/lib/order-shop-destination";

export async function OrderShopDestinations({ audience, before }: { audience: "ADMIN" | "DRIVER"; before?: string }) {
  const rows = await orderShopDestinations(audience, typeof before === "string" && before.length <= 160 ? before : null);
  const items = rows.slice(0, 50);
  const path = audience === "ADMIN" ? "/admin/retailer-locations" : "/driver/locations";
  return <section className="admin-list-page" aria-labelledby="shop-locations">
    <h1 id="shop-locations">مواقع المحلات للطلبات</h1>
    <p>{audience === "DRIVER" ? "مواقع المحلات المحفوظة للطلبات المكلّف بتوصيلها." : "مواقع المحلات المحفوظة عند إنشاء الطلبات."}</p>
    {!items.length && <p>ما في طلبات بموقع محل محفوظ في هذه الصفحة.</p>}
    <div style={{ display: "grid", gap: ".75rem" }}>{items.map(item => <article className="card" key={item.orderId}>
      <h2>{item.shopName}</h2><p>الطلب: <bdi>{item.orderId}</bdi></p><p>{[item.city, item.zone, item.address].filter(Boolean).join("، ")}</p>
      <a className="btn btn-secondary" href={`https://<scrubbed-url-domain>/maps/dir/?$%7Bnew URLSearchParams({ api: "1", destination: `${item.latitude},${item.longitude}` })}`} target="_blank" rel="noreferrer">افتح اتجاهات التوصيل</a>
    </article>)}</div>
    <nav aria-label="صفحات المواقع" style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>{before && <Link href={path}>الصفحة الأولى</Link>}{rows.length > 50 && <Link href={`${path}?${new URLSearchParams({ before: items[items.length - 1].orderId })}`}>الصفحة التالية</Link>}</nav>
  </section>;
}
