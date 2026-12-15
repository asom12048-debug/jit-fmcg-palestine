"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATALOG_IMAGE_MAX_BYTES } from "@/lib/catalog-image-upload";
import { catalogCrop, MAX_CATALOG_EDGE } from "@/lib/catalog-image-crop";
import "./catalog-image-editor.css";

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

export function CatalogImageEditor({ file, disabled, onApply }: { file: File; disabled: boolean; onApply: (file: File | null) => void }) {
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState("");
  const preview = useRef<HTMLCanvasElement>(null);
  const life = useRef(0);

  function reset(image: HTMLImageElement) {
    const factor = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    setWidth(String(Math.max(1, Math.round(image.naturalWidth * factor))));
    setHeight(String(Math.max(1, Math.round(image.naturalHeight * factor))));
    setZoom(1); setX(50); setY(50);
  }

  useEffect(() => {
    const lifecycle = life;
    const revision = ++lifecycle.current;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (lifecycle.current !== revision) return;
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 36_000_000) {
        setError("اختر صورة لا تتجاوز 36 ميغابكسل."); return;
      }
      reset(image); setSource(image);
    };
    image.onerror = () => { if (lifecycle.current === revision) setError("تعذر قراءة الصورة المختارة."); };
    image.src = url;
    return () => { ++lifecycle.current; image.onload = null; image.onerror = null; URL.revokeObjectURL(url); };
  }, [file]);

  const w = Number(width), h = Number(height);
  const crop = useMemo(() => source && catalogCrop(source.naturalWidth, source.naturalHeight, w, h, zoom, x, y), [source, w, h, zoom, x, y]);
  useEffect(() => {
    const canvas = preview.current;
    if (!source || !crop || !canvas) return;
    const factor = Math.min(1, 400 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * factor)); canvas.height = Math.max(1, Math.round(h * factor));
    canvas.getContext("2d")?.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
  }, [source, crop, w, h]);

  function change(edit: () => void) { onApply(null); setApplied(false); setError(""); edit(); }
  async function apply() {
    if (!source || !crop || busy || disabled) return;
    const revision = life.current;
    setBusy(true); setError(""); onApply(null); setApplied(false);
    try {
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
      let blob = await encode(canvas, "image/webp", .88);
      if (blob?.type === "image/webp" && blob.size > CATALOG_IMAGE_MAX_BYTES) blob = await encode(canvas, "image/webp", .68);
      if (life.current !== revision) return;
      if (!blob?.size || blob.size > CATALOG_IMAGE_MAX_BYTES) { setError("النتيجة أكبر من 750 كيلوبايت. قلّل الأبعاد وحاول مرة ثانية."); return; }
      if (blob.type !== "image/webp" && blob.type !== "image/png") throw new Error("format");
      onApply(new File([blob], blob.type === "image/webp" ? "catalog.webp" : "catalog.png", { type: blob.type })); setApplied(true);
    } catch { if (life.current === revision) setError("تعذر تجهيز الصورة. جرّب صورة ثانية."); }
    finally { if (life.current === revision) setBusy(false); }
  }

  return <fieldset className="catalog-crop" disabled={disabled || busy}>
    <legend>قصّ الصورة وتغيير أبعادها</legend>
    {!source && !error && <p role="status">جارٍ فتح الصورة…</p>}
    {source && <>
      <div className="catalog-crop-grid"><label>العرض (بكسل)<input type="number" min={1} max={MAX_CATALOG_EDGE} value={width} onChange={e => change(() => setWidth(e.target.value))} /></label><label>الارتفاع (بكسل)<input type="number" min={1} max={MAX_CATALOG_EDGE} value={height} onChange={e => change(() => setHeight(e.target.value))} /></label></div>
      <div className="catalog-crop-presets"><button type="button" onClick={() => change(() => { setWidth("800"); setHeight("800"); })}>مربّع 800 × 800</button><button type="button" onClick={() => change(() => { setWidth("1200"); setHeight("675"); })}>عريض 1200 × 675</button><button type="button" onClick={() => change(() => reset(source))}>إعادة الضبط</button></div>
      <label>تكبير القصّ<input type="range" min={1} max={4} step={.05} value={zoom} onChange={e => change(() => setZoom(Number(e.target.value)))} /></label>
      <div className="catalog-crop-grid"><label>موقع القصّ أفقيًا<input dir="ltr" type="range" min={0} max={100} value={x} onChange={e => change(() => setX(Number(e.target.value)))} /></label><label>موقع القصّ عموديًا<input dir="ltr" type="range" min={0} max={100} value={y} onChange={e => change(() => setY(Number(e.target.value)))} /></label></div>
      {crop ? <canvas ref={preview} role="img" aria-label="معاينة نتيجة القصّ" /> : <p role="status">أدخل عرضًا وارتفاعًا من 1 إلى 1600 بكسل.</p>}
      <button type="button" className="btn btn-secondary" disabled={!crop || applied} onClick={() => void apply()}>{busy ? "جارٍ تجهيز الصورة…" : "تطبيق القصّ والأبعاد"}</button>
      {applied && <p role="status">الصورة جاهزة. اضغط «حفظ» لرفعها.</p>}
    </>}
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}
