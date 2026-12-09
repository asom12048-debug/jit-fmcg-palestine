"use client";

import { useId, useState } from "react";

export function DriverMapPreview({ src, shop }: { src: string; shop: string }) {
 const [open, setOpen] = useState(false);
 const panel = useId();
 return <div className="driver-map-preview">
  <button type="button" aria-expanded={open} aria-controls={panel} className="btn btn-secondary" onClick={() => setOpen(value => !value)}>{open ? "إخفاء الخريطة" : "معاينة موقع المحل"}</button>
  <div id={panel} hidden={!open}>{open && <>
   <iframe title={`خريطة موقع ${shop}`} src={src} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin"/>
   <small>الخريطة من OpenStreetMap. إذا تعذّر عرضها، استخدم زر الاتجاهات.</small>
  </>}</div>
 </div>;
}
