"use client";

import { useRef, useState } from "react";
import { addGalleryImage, removeGalleryImage } from "@/app/(admin)/admin/products/merchandising/gallery-actions";
import { saveGalleryOrder } from "@/app/(admin)/admin/products/merchandising/gallery-order-action";
import { MAX_CATALOG_SOURCE_BYTES } from "@/lib/catalog-image-crop";
import { moveGalleryImage, sameGalleryOrder } from "@/lib/catalog-gallery-order";
import { CATALOG_GALLERY_LIMIT, catalogGalleryPath } from "@/lib/catalog-gallery-path";
import { CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { CatalogImageEditor } from "./catalog-image-editor";
import { CatalogImage } from "./catalog-product-media";
import "./catalog-gallery-order.css";

export function CatalogGalleryEditor({ productId, imageIds }: { productId: string; imageIds: string[] }) {
  const [queue, setQueue] = useState<{ key: number; source: File; edited: File | null }[]>([]);
  const [draft, setDraft] = useState<{ base: string[]; order: string[] } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const drag = useRef<string | null>(null);
  const nextKey = useRef(0);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const ids = draft && sameGalleryOrder(draft.base, imageIds) ? draft.order : imageIds;
  const dirty = !sameGalleryOrder(ids, imageIds);
  const remaining = Math.max(0, CATALOG_GALLERY_LIMIT - imageIds.length - queue.length);
  const ready = queue.filter(item => item.edited !== null);
  function move(from: string, to: string) {
    if (inFlight.current || from === to || !ids.includes(from) || !ids.includes(to)) return;
    const order = moveGalleryImage(ids, from, to);
    setDraft({ base: imageIds, order });
    setStatus(`تم نقل الصورة إلى الموقع ${order.indexOf(from) + 1}. ${sameGalleryOrder(order, imageIds) ? "هذا هو الترتيب المحفوظ." : "احفظ الترتيب لتطبيقه."}`);
  }
  async function saveOrder() {
    if (inFlight.current || !dirty) return;
    inFlight.current = true; setBusy(true); setStatus("");
    try {
      const result = await saveGalleryOrder(productId, imageIds, ids);
      if (result.ok) setDraft(null);
      setStatus(result.ok ? "تم حفظ ترتيب الصور في الكتالوج." : result.message);
    } catch { setStatus("تعذّر حفظ الترتيب. حاول مرة ثانية."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function upload() {
    if (inFlight.current || dirty || !ready.length) return;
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
    } catch { setStatus("تعذّر إكمال الرفع. تأكّد من الصور المحفوظة قبل المحاولة مجددًا."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function remove(id: string) {
    if (inFlight.current || dirty || !window.confirm("حذف هذه الصورة من المعرض؟")) return;
    inFlight.current = true; setBusy(true); setStatus("");
    try { const result = await removeGalleryImage(productId, id); setStatus(result.ok ? "تم حذف الصورة." : result.message); }
    catch { setStatus("تعذّر حذف الصورة. حاول مرة ثانية."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <div className="catalog-editor">
    <p>حتى {CATALOG_GALLERY_LIMIT} صور إضافية، غير الصورة الرئيسية. جهّز القصّ والأبعاد لكل صورة قبل رفعها.</p>
    {ids.length > 1 && <p>اسحب من مقبض الصورة وأفلتها بالموقع المطلوب، أو استخدم «قدّم» و«أخّر»، ثم احفظ الترتيب.</p>}
    {!!ids.length && <ol className="catalog-gallery-order" aria-label="ترتيب صور المعرض">{ids.map((id, index) => <li key={id} data-drop-target={dropTarget === id && drag.current !== id} onDragOver={event => {
      if (!drag.current || busy) return;
      event.preventDefault(); event.dataTransfer.dropEffect = "move"; setDropTarget(id);
    }} onDrop={event => {
      if (!drag.current || busy) return;
      event.preventDefault(); move(drag.current, id); drag.current = null; setDropTarget(null);
    }}>
      <div className="catalog-gallery-sort-handle" draggable={!busy && ids.length > 1} onDragStart={event => {
        if (inFlight.current || ids.length < 2) { event.preventDefault(); return; }
        drag.current = id; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", id);
      }} onDragEnd={() => { drag.current = null; setDropTarget(null); }}>
        <span>{index + 1}{ids.length > 1 && <span aria-hidden="true"> · ⠿</span>}</span><CatalogImage src={catalogGalleryPath(id)} alt={`صورة محفوظة ${index + 1}`} width={110} height={80} />
      </div>
      <div className="catalog-gallery-order-buttons">{ids.length > 1 && <><button type="button" aria-label={`قدّم الصورة ${index + 1}`} disabled={busy || index === 0} onClick={() => move(id, ids[index - 1])}>قدّم</button><button type="button" aria-label={`أخّر الصورة ${index + 1}`} disabled={busy || index === ids.length - 1} onClick={() => move(id, ids[index + 1])}>أخّر</button></>}<button type="button" className="btn btn-secondary" disabled={busy || dirty} onClick={() => void remove(id)}>حذف صورة {index + 1}</button></div>
    </li>)}</ol>}
    {dirty && <div className="catalog-gallery-order-buttons"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => void saveOrder()}>حفظ الترتيب</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setDraft(null); setStatus("تم استرجاع الترتيب المحفوظ."); }}>إلغاء الترتيب</button></div>}
    <label>اختيار صور من الجهاز<input type="file" multiple accept={CATALOG_IMAGE_TYPES.join(",")} disabled={busy || dirty || !remaining} onChange={event => {
      const files = Array.from(event.target.files ?? []); event.target.value = "";
      if (!files.length) return;
      if (files.length > remaining) { setStatus(`المتاح ${remaining} صور إضافية فقط.`); return; }
      if (files.some(f => !f.size || f.size > MAX_CATALOG_SOURCE_BYTES || (f.type && !CATALOG_IMAGE_TYPES.some(type => type === f.type)))) { setStatus("اختر ملفات JPG أو PNG أو WebP بحجم لا يتجاوز 12 ميغابايت لكل ملف."); return; }
      setStatus("");
      const entries = files.map(source => ({ key: nextKey.current++, source, edited: null }));
      setQueue(current => [...current, ...entries]);
    }} /></label>
    {queue.map((item, index) => <details key={item.key} open={index === 0 || undefined}><summary style={{ overflowWrap: "anywhere" }}><bdi>{item.source.name}</bdi>{item.edited ? " · جاهزة" : " · بحاجة للتجهيز"}</summary><CatalogImageEditor file={item.source} disabled={busy} onApply={edited => setQueue(current => current.map(entry => entry.key === item.key ? { ...entry, edited } : entry))} /><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setQueue(current => current.filter(entry => entry.key !== item.key))}>إلغاء اختيار الصورة</button></details>)}
    {!!queue.length && <button type="button" className="btn btn-primary" disabled={busy || dirty || !ready.length} onClick={() => void upload()}>{busy ? "جارٍ الحفظ…" : `رفع الصور الجاهزة (${ready.length})`}</button>}
    <p role="status">{status}</p>
  </div>;
}
