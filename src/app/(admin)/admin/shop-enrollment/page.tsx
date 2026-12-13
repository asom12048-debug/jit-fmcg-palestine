import { FieldShopBonusForm, FieldShopGrantForm } from "@/components/field-shop-admin-forms";
import { CatalogImage } from "@/components/catalog-product-media";
import { requireRole } from "@/lib/authorize";
import { googleMapsDirectionsUrl } from "@/lib/google-maps-url";
import { fieldEnrollments } from "@/lib/shop-field-agents";
import { nis } from "@/lib/money";

export default async function ShopEnrollmentAdminPage() {
 await requireRole(["ADMIN"]);
 const rows = await fieldEnrollments(null);
 return (
  <section className="admin-list-page">
   <h1>تسجيل المحلات وبونص المندوبين</h1>
   <FieldShopGrantForm />
   <h2>آخر 100 تسجيل</h2>
   <p>الاعتماد لا ينفذ أي دفعة. سجّل الصرف فقط بعد إضافته إلى كشف الراتب.</p>
   {rows.map(row => {
    const { latitude, longitude } = row;
    const directionsHref = latitude !== null && longitude !== null ? googleMapsDirectionsUrl(latitude, longitude) : null;
    return (
     <article className="card" key={row.storeId}>
      <h3>{row.shopName}</h3>
      <p>المندوب: {row.agentName}</p>
      <p>{[row.city, row.zone, row.address].filter(Boolean).join("، ")}</p>
      {directionsHref && <a href={directionsHref} target="_blank" rel="noopener noreferrer">موقع المحل</a>}
      <CatalogImage src={`/api/field-shop-photo/${encodeURIComponent(row.storeId)}`} alt={`واجهة ${row.shopName}`} width={260} height={150} />
      {row.paidAt ? (
       <p>مسجّلة كمصروفة: {nis(row.bonus ?? "0")} · مرجع: <bdi>{row.payrollRef}</bdi></p>
      ) : row.bonus ? (
       <><p>المبلغ المعتمد: {nis(row.bonus)}</p><FieldShopBonusForm key="paid" id={row.storeId} mode="paid" /></>
      ) : row.activatedAt ? (
       <FieldShopBonusForm key="approve" id={row.storeId} mode="approve" />
      ) : <p>بانتظار تفعيل التاجر.</p>}
     </article>
    );
   })}
  </section>
 );
}
