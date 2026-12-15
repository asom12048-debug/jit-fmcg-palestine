"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { saveBrandMerchandising, saveProductMerchandising } from "@/app/(admin)/admin/products/merchandising/actions";
import { catalogImageUrl } from "@/lib/catalog-image-url";
import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES } from "@/lib/catalog-image-upload";
import { MAX_CATALOG_SOURCE_BYTES } from "@/lib/catalog-image-crop";
import { CatalogImageEditor } from "./catalog-image-editor";

const modes = [["keep", "الإبقاء على الصورة الحالية"], ["upload", "رفع صورة من الجهاز"], ["link", "استخدام رابط صورة"], ["remove", "إزالة الصورة"]] as const;
type Mode = (typeof modes)[number][0];
export function CatalogMerchandisingForm({ id, brand, description = "", imageUrl }: { id: string; brand?: never; description?: string | null; imageUrl?: string | null } | { id?: never; brand: string; description?: never; imageUrl?: string | null }) {
  const [mode, setMode] = useState<Mode>("keep");
  const [desc, setDesc] = useState(description ?? "");
  const [url, setUrl] = useState(imageUrl?.startsWith("https://") ? imageUrl : "");
  const [file, setFile] = useState<File | null>(null);
  const [revision, setRevision] = useState(0);
  const [prepared, setPrepared] = useState<File | null>(null);
  const [linkPreview, setLinkPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const preview = mode === "link" ? linkPreview : mode === "keep" ? imageUrl : null;
  const [state, action, pending] = useActionState(async (prev: { ok: boolean; message: string }, form: FormData) => {
    if (mode === "upload") {
      if (!prepared || prepared.size > CATALOG_IMAGE_MAX_BYTES) return { ok: false, message: "طبّق القصّ والأبعاد قبل الحفظ." };
      form.set("imageFile", prepared);
    }
    const saved = await (brand ? saveBrandMerchandising : saveProductMerchandising)(prev, form);
    if (saved.ok) { setMode("keep"); setFile(null); setPrepared(null); setLinkPreview(null); setBrokenSrc(null); }
    return saved;
  }, { ok: false, message: "" });
  return <form action={action} className="catalog-editor">
    {brand ? <input type="hidden" name="brand" value={brand} /> : <><input type="hidden" name="id" value={id} /><label>نبذة عن الصنف<textarea rows={3} name="description" maxLength={1000} value={desc} onChange={e => setDesc(e.target.value)} readOnly={pending} /></label></>}
    <label>{brand ? "شعار الماركة" : "صورة الصنف"}<select name="mode" value={mode} onChange={e => { setMode(e.target.value as Mode); setFile(null); setPrepared(null); setFileError(""); setLinkPreview(null); setBrokenSrc(null); }} disabled={pending}>{modes.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label>
    {mode === "upload" && <><label>اختر ملف صورة<input type="file" accept={CATALOG_IMAGE_TYPES.join(",")} disabled={pending} onChange={e => {
      const selected = e.target.files?.[0]; setFile(null); setPrepared(null); setRevision(value => value + 1); setFileError("");
      if (!selected) return;
      if (!selected.size || selected.size > MAX_CATALOG_SOURCE_BYTES) { setFileError("اختر صورة لا يتجاوز حجمها 12 ميغابايت."); e.target.value = ""; return; }
      if (selected.type && !CATALOG_IMAGE_TYPES.some(type => type === selected.type)) { setFileError("اختر صورة JPG أو PNG أو WebP."); e.target.value = ""; return; }
      setFile(selected);
    }} /></label><p>JPG أو PNG أو WebP. الحد للملف النهائي بعد التعديل 750 كيلوبايت.</p>{fileError && <p role="alert">{fileError}</p>}{file && <CatalogImageEditor key={revision} file={file} disabled={pending} onApply={setPrepared} />}</>}
    {mode === "link" && <><label>رابط HTTPS للصورة<input name="imageUrl" type="url" inputMode="url" dir="ltr" maxLength={2048} value={url} onChange={e => { setUrl(e.target.value); setLinkPreview(null); setBrokenSrc(null); }} readOnly={pending} required /></label><button type="button" className="btn btn-secondary" disabled={pending || !catalogImageUrl(url.trim())} onClick={() => { setBrokenSrc(null); setLinkPreview(catalogImageUrl(url.trim())); }}>معاينة الرابط</button></>}
    {preview && (brokenSrc === preview ? <p role="status">تعذر فتح الصورة للمعاينة.</p> : <Image key={preview} src={preview} alt="معاينة الصورة" width={240} height={120} loading="lazy" unoptimized style={{ maxWidth: "100%", height: "120px", objectFit: "contain" }} referrerPolicy="no-referrer" onError={() => setBrokenSrc(preview)} />)}
    <button type="submit" disabled={pending || (mode === "upload" && !prepared) || (mode === "link" && !catalogImageUrl(url.trim()))} className="btn btn-primary">{pending ? "جارٍ الحفظ…" : "حفظ"}</button><p role="status">{state.message}</p>
  </form>;
}
