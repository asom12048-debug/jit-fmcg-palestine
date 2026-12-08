"use client";

import { useActionState } from "react";
import { updateCatalogProduct } from "@/app/(admin)/admin/products/catalog-actions";

type CatalogProduct = { id: string; name: string; category: string; brand: string | null; unitSize: string; isActive: boolean };

export function CatalogProductForm({ product }: { product: CatalogProduct }) {
  const [message, action, pending] = useActionState(updateCatalogProduct, "");
  return <details><summary>تعديل بيانات الصنف في الكتالوج</summary><form action={action} className="catalog-editor">
    <input type="hidden" name="id" value={product.id} />
    <label>اسم الصنف<input name="name" required maxLength={160} defaultValue={product.name} /></label>
    <label>القسم<input name="category" required maxLength={100} defaultValue={product.category} /></label>
    <label>الماركة<input name="brand" maxLength={100} defaultValue={product.brand ?? ""} /></label>
    <label>الحجم / وصف العلبة<input name="unitSize" required maxLength={100} defaultValue={product.unitSize} /></label>
    <label>الظهور في الكتالوج<select name="active" defaultValue={product.isActive ? "yes" : "no"}><option value="yes">ظاهر</option><option value="no">مخفي</option></select></label>
    <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "جارٍ الحفظ…" : "حفظ بيانات الصنف"}</button><p role="status">{message}</p>
  </form></details>;
}
