import { DriverMapPreview } from "./driver-map-preview";
import { driverStopLinks } from "@/lib/driver-stop-links";

const labels = { order: "GPS: محفوظ مع الطلب", registration: "GPS: من تسجيل المحل", missing: "GPS: غير متاح" };
export function DriverStopTools({ shop, links }: { shop: string; links: ReturnType<typeof driverStopLinks> }) {
 const { directions, dial, preview, googleMaps, gpsStatus } = links;
 return <div aria-label="أدوات موقع المحل والاتصال">
  <p><span className={`badge ${gpsStatus === "missing" ? "badge-warning" : "badge-info"}`}>{labels[gpsStatus]}</span></p>
  <div className="driver-ready-actions">
   {dial ? <a className="btn btn-secondary" href={dial} aria-label={`اتصل بالعميل: ${shop}`}>اتصل بالعميل</a> : <span className="driver-ready-note">رقم اتصال غير متاح</span>}
   {googleMaps && <a className="btn btn-secondary" href={googleMaps} target="_blank" rel="noopener noreferrer">فتح الموقع في خرائط Google</a>}
   {directions ? <a className="btn btn-secondary" href={directions.href} target="_blank" rel="noopener noreferrer" aria-label={`افتح اتجاهات التوصيل إلى ${shop}`}>افتح الاتجاهات</a> : <span className="driver-ready-note">راجع العنوان أو اتصل بالعميل قبل الانطلاق.</span>}
  </div>
  {preview && <DriverMapPreview src={preview} shop={shop}/>}
 </div>;
}
