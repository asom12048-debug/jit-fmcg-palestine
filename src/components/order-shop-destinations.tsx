import Link from "next/link";
import { deliveryDirections } from "@/lib/delivery-directions";
import { orderShopDestinations } from "@/lib/order-shop-destination";

export async function OrderShopDestinations({ audience, before }: { audience: "ADMIN" | "DRIVER"; before?: string }) {
 const rows = await orderShopDestinations(audience, typeof before === "string" && before.length <= 160 ? before : null);
 const items = rows.slice(0, 50);
 const path = audience === "ADMIN" ? "/admin/retailer-locations" : "/driver/locations";
 return <section className="admin-list-page ops-destination-list" aria-labelledby="shop-locations">
  <h1 id="shop-locations">مواقع المحلات للطلبات</h1>
  <p>{audience === "DRIVER" ? "مواقع المحلات المحفوظة للطلبات المكلّف بتوصيلها." : "مواقع المحلات المحفوظة عند إنشاء الطلبات."}</p>
  {!items.length && <p>ما في طلبات بموقع محل محفوظ في هذه الصفحة.</p>}
  <div className="ops-destination-grid">{items.map(item => {
   const directions = deliveryDirections(item);
   return <article className="card" key={item.orderId}>
    <h2>{item.shopName}</h2><p>الطلب: <bdi>{item.orderId}</bdi></p><p>{[item.city, item.zone, item.address].filter(Boolean).join("، ")}</p>
    {directions ? <a className="btn btn-secondary driver-directions" href={directions.href} target="_blank" rel="noopener noreferrer" aria-label={`فتح اتجاهات التوصيل إلى ${item.shopName} في خرائط Google`}>افتح اتجاهات التوصيل</a> : <p>الإحداثيات المحفوظة غير صالحة للملاحة.</p>}
   </article>;
  })}</div>
  <nav aria-label="صفحات المواقع" className="shop-ops-actions">{before && <Link className="btn btn-secondary" href={path}>الصفحة الأولى</Link>}{rows.length > 50 && <Link className="btn btn-secondary" href={`${path}?${new URLSearchParams({ before: items[items.length - 1].orderId })}`}>الصفحة التالية</Link>}</nav>
 </section>;
}
