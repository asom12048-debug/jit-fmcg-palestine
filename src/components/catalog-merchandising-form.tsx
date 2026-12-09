"use client";

import { useActionState, useState } from "react";
import { saveBrandMerchandising, saveProductMerchandising } from "@/app/(admin)/admin/products/merchandising/actions";
import { catalogImageUrl } from "@/lib/catalog-image-url";

export function CatalogMerchandisingForm({ id, brand, description = "", imageUrl }: { id: string; brand?: never; description?: string | null; imageUrl?: string | null } | { id?: never; brand: string; description?: never; imageUrl?: string | null }) {
  const [status, action, pending] = useActionState(brand ? saveBrandMerchandising : saveProductMerchandising, "");
  const [url, setUrl] = useState(imageUrl ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  return <form action={action} className="catalog-editor">
    {brand ? <input type="hidden" name="brand" value={brand} /> : <><input type="hidden" name="id" value={id} /><label>نبذة عن الصنف<textarea rows={3} name="description" maxLength={1000} defaultValue={description ?? ""} /></label></>}
    <label>{brand ? "رابط شعار الماركة" : "رابط صورة الصنف"}<input name="imageUrl" type="url" inputMode="url" dir="ltr" maxLength={2048} value={url} onChange={event => { setUrl(event.target.value); setPreview(null); setBroken(false); }} /></label>
    <p>استخدم رابط HTTPS عامًا ومباشرًا. اتركه فارغًا واحفظ لإزالة الصورة.</p>
    <button type="button" className="btn btn-secondary" disabled={!catalogImageUrl(url.trim())} onClick={() => { setBroken(false); setPreview(catalogImageUrl(url.trim())); }}>معاينة الصورة</button>
    {preview && (broken ? <p role="status">تعذر تحميل المعاينة. تحقق من الرابط.</p> : <img key={preview} src={preview} alt="معاينة الصورة المضافة" height={100} style={{ maxWidth: "100%", objectFit: "contain" }} referrerPolicy="no-referrer" onError={() => setBroken(true)} />)}
    <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "جارٍ الحفظ…" : "حفظ"}</button><p role="status">{status}</p>
  </form>;
}
