"use client";

import { useRef, useState } from "react";
import { addGalleryImage, removeGalleryImage } from "@/app/(admin)/admin/products/merchandising/gallery-actions";
import { MAX_CATALOG_SOURCE_BYTES } from "@/lib/catalog-image-crop";
import { CATALOG_GALLERY_LIMIT, catalogGalleryPath } from "@/lib/catalog-gallery-path";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { CatalogImageEditor } from "./catalog-image-editor";
import { CatalogImage } from "./catalog-product-media";

export function CatalogGalleryEditor({ productId, imageIds }: { productId: string; imageIds: string[] }) {
  const [queue, setQueue] = useState<{ key: number; source: File; edited: File | null }[]>([]);
  const nextKey = useRef(0);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const remaining = Math.max(0, CATALOG_GALLERY_LIMIT - imageIds.length - queue.length);
  const ready = queue.filter(item => item.edited !== null);
  async function upload() {
    if (inFlight.current || !ready.length) return;
    inFlight.current = true; setBusy(true); setStatus("");
    let saved = 0;
    try {
      for (const item of ready) {
        if (!item.edited) continue;
        const form = new FormData(); form.set("imageFile", item.edited);
        const result = await addGalleryImage(productId, form);
        if (!result.ok) { setStatus(`تم رفع ${saved} صورة. ${result.message}`); return; }
        saved++;
        setQueue(current => current.filter(entry => entry.key !== item.key));
      }
      setStatus(`تم رفع ${saved} صورة للمعرض.`);
    } catch { setStatus(`تعذّر إكمال الرفع. تأكّد من الصور المحفوظة قبل المحاولة مجددًا.`); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function remove(id: string) {
    if (inFlight.current || !window.confirm("حذف هذه الصورة من المعرض؟")) return;
    inFlight.current = true; setBusy(true); setStatus("");
    try { const result = await removeGalleryImage(productId, id); setStatus(result.ok ? "تم حذف الصورة." : result.message); }
    catch { setStatus("تعذّر حذف الصورة. حاول مرة ثانية."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <div className="catalog-editor">
    <p>حتى {CATALOG_GALLERY_LIMIT} صور إضافية، غير الصورة الرئيسية. جهّز القصّ والأبعاد لكل صورة قبل رفعها.</p>
    <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>{imageIds.map((id, index) => <div key={id}><CatalogImage src={catalogGalleryPath(id)} alt={`صورة محفوظة ${index + 1}`} width={110} height={80} /><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void remove(id)}>حذف صورة {index + 1}</button></div>)}</div>
    <label>اختيار صور من الجهاز<input type="file" multiple accept={CATALOG_IMAGE_TYPES.join(",")} disabled={busy || !remaining} onChange={event => {
      const files = Array.from(event.target.files ?? []); event.target.value = "";
      if (!files.length) return;
      if (files.length > remaining) { setStatus(`المتاح ${remaining} صور إضافية فقط.`); return; }
      if (files.some(f => !f.size || f.size > MAX_CATALOG_SOURCE_BYTES || (f.type && !CATALOG_IMAGE_TYPES.some(type => type === f.type)))) { setStatus("اختر ملفات JPG أو PNG أو WebP بحجم لا يتجاوز 12 ميغابايت لكل ملف."); return; }
      setStatus("");
      const entries = files.map(source => ({ key: nextKey.current++, source, edited: null }));
      setQueue(current => [...current, ...entries]);
    }} /></label>
    {queue.map((item, index) => <details key={item.key} open={index === 0 || undefined}><summary style={{ overflowWrap: "anywhere" }}><bdi>{item.source.name}</bdi>{item.edited ? " · جاهزة" : " · بحاجة للتجهيز"}</summary><CatalogImageEditor file={item.source} disabled={busy} onApply={edited => setQueue(current => current.map(entry => entry.key === item.key ? { ...entry, edited } : entry))} /><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setQueue(current => current.filter(entry => entry.key !== item.key))}>إلغاء اختيار الصورة</button></details>)}
    {!!queue.length && <button type="button" className="btn btn-primary" disabled={busy || !ready.length} onClick={() => void upload()}>{busy ? "جارٍ الحفظ…" : `رفع الصور الجاهزة (${ready.length})`}</button>}
    <p role="status">{status}</p>
  </div>;
}
