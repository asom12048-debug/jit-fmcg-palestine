"use client";

import { useEffect, useId, useState } from "react";
import { catalogProductPath } from "@/lib/catalog-product-path";

export function CatalogProductShare({ productId }: { productId: string }) {
  const inputId = useId();
  const [origin, setOrigin] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const link = origin ? new URL(catalogProductPath(productId), origin).href : "";
  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setStatus("تم نسخ رابط الصنف."); }
    catch { setStatus("تعذّر النسخ تلقائيًا. انسخ الرابط من الحقل."); }
  }
  return <details style={{ marginBlock: "1rem" }}>
    <summary style={{ cursor: "pointer" }}>مشاركة رابط الصنف</summary>
    <label htmlFor={inputId}>الرابط المباشر</label>
    <div className="catalog-detail-actions">
      <input id={inputId} type="url" dir="ltr" readOnly value={link} onFocus={event => event.currentTarget.select()} style={{ flex: "1 1 14rem", minInlineSize: 0 }} />
      <button type="button" className="btn btn-secondary" disabled={!link} onClick={() => void copy()}>نسخ الرابط</button>
    </div>
    <p role="status">{status}</p>
  </details>;
}
