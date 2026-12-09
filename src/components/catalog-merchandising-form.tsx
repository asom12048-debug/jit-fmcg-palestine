"use client";

import { useActionState, useEffect, useState } from "react";
import { saveBrandMerchandising, saveProductMerchandising } from "@/app/(admin)/admin/products/merchandising/actions";
import { catalogImageUrl } from "@/lib/catalog-image-url";
import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";

const modes = [["keep", "الإبقاء على الصورة الحالية"], ["upload", "رفع صورة من الجهاز"], ["link", "استخدام رابط صورة"], ["remove", "إزالة الصورة"]] as const;
type Mode = (typeof modes)[number][0];
export function CatalogMerchandisingForm({ id, brand, description = "", imageUrl }: { id: string; brand?: never; description?: string | null; imageUrl?: string | null } | { id?: never; brand: string; description?: never; imageUrl?: string | null }) {
  const [mode, setMode] = useState<Mode>("keep");
  const [desc, setDesc] = useState(description ?? "");
  const [url, setUrl] = useState(imageUrl?.startsWith("https://") ? imageUrl : "");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [linkPreview, setLinkPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!file || mode !== "upload") { setFilePreview(null); return; }
    const source = URL.createObjectURL(file);
    setFilePreview(source);
    return () => URL.revokeObjectURL(source);
  }, [file, mode]);
  const preview = mode === "upload" ? filePreview : mode === "link" ? linkPreview : mode === "keep" ? imageUrl : null;
  const [state, action, pending] = useActionState(async (prev: { ok: boolean; message: string }, form: FormData) => {
    if (mode === "upload") {
      if (!file || file.size > CATALOG_IMAGE_MAX_BYTES) return { ok: false, message: "اختر صورة لا يتجاوز حجمها 750 كيلوبايت." };
      form.set("imageFile", file);
    }
    const saved = await (brand ? saveBrandMerchandising : saveProductMerchandising)(prev, form);
    if (saved.ok) { setMode("keep"); setFile(null); setLinkPreview(null); setBrokenSrc(null); }
    return saved;
  }, { ok: false, message: "" });
  return <form action={action} className="catalog-editor">
    {brand ? <input type="hidden" name="brand" value={brand} /> : <><input type="hidden" name="id" value={id} /><label>نبذة عن الصنف<textarea rows={3} name="description" maxLength={1000} value={desc} onChange={event => setDesc(event.target.value)} readOnly={pending} /></label></>}
    <label>{brand ? "شعار الماركة" : "صورة الصنف"}<select name="mode" value={mode} onChange={event => { setMode(event.target.value as Mode); setFile(null); setFileError(""); setLinkPreview(null); setBrokenSrc(null); }} disabled={pending}>{modes.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label>
    {mode === "upload" && <><label>اختر ملف صورة<input type="file" accept={CATALOG_IMAGE_TYPES.join(",")} disabled={pending} onChange={event => {
      const selected = event.target.files?.[0]; setFile(null); setBrokenSrc(null); setFileError("");
      if (!selected) return;
      if (!selected.size || selected.size > CATALOG_IMAGE_MAX_BYTES) { setFileError("حجم الصورة لازم يكون أقل من أو يساوي 750 كيلوبايت."); event.target.value = ""; return; }
      if (selected.type && !CATALOG_IMAGE_TYPES.some(type => type === selected.type)) { setFileError("اختر صورة JPG أو PNG أو WebP."); event.target.value = ""; return; }
      setFile(selected);
    }} /></label><p>JPG أو PNG أو WebP، حتى 750 كيلوبايت.</p>{file && <p dir="auto" style={{ overflowWrap: "anywhere" }}>{file.name}</p>}{fileError && <p role="alert">{fileError}</p>}</>}
    {mode === "link" && <><label>رابط HTTPS للصورة<input name="imageUrl" type="url" inputMode="url" dir="ltr" maxLength={2048} value={url} onChange={event => { setUrl(event.target.value); setLinkPreview(null); setBrokenSrc(null); }} readOnly={pending} required /></label><button type="button" className="btn btn-secondary" disabled={pending || !catalogImageUrl(url.trim())} onClick={() => { setBrokenSrc(null); setLinkPreview(catalogImageUrl(url.trim())); }}>معاينة الرابط</button></>}
    {preview && (brokenSrc === preview ? <p role="status">تعذر فتح الصورة للمعاينة.</p> : <img key={preview} src={preview} alt="معاينة الصورة" height={120} loading="lazy" style={{ maxWidth: "100%", objectFit: "contain" }} referrerPolicy="no-referrer" onError={() => setBrokenSrc(preview)} />)}
    <button type="submit" disabled={pending || (mode === "upload" && (!file || !filePreview || brokenSrc === filePreview)) || (mode === "link" && !catalogImageUrl(url.trim()))} className="btn btn-primary">{pending ? "جارٍ الحفظ…" : "حفظ"}</button><p role="status">{state.message}</p>
  </form>;
}
