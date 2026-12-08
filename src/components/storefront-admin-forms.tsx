"use client";
import { useActionState } from "react";
import { savePresentation, saveStorefront } from "@/app/(admin)/admin/products/presentation-actions";

export function StorefrontSettingsForm({ settings }: { settings: { brand: string; headline: string; catalogTitle: string; offersTitle: string } }) {
  const [status, action, pending] = useActionState(saveStorefront, "");
  const fields = [["brand", "اسم المتجر"], ["headline", "عنوان الواجهة"], ["catalogTitle", "اسم الكتالوج"], ["offersTitle", "اسم قسم العروض"]] as const;
  return <details className="card"><summary>نصوص واجهة التاجر</summary><form action={action} className="catalog-editor">{fields.map(([field, label]) => <label key={field}>{label}<input name={field} required maxLength={160} defaultValue={settings[field]} /></label>)}<button type="submit" disabled={pending} className="btn btn-primary">حفظ النصوص</button><p role="status">{status}</p></form></details>;
}

export function StorefrontProductForm({ id, value }: { id: string; value?: { displayName: string | null; productType: string | null; offerLabel: string | null; offerEnabled: boolean } }) {
  const [status, action, pending] = useActionState(savePresentation, "");
  return <details><summary>الاسم والنوع والعرض في واجهة التاجر</summary><form action={action} className="catalog-editor"><input type="hidden" name="productId" value={id} /><label>اسم العرض للصنف<input name="displayName" maxLength={160} defaultValue={value?.displayName ?? ""} /></label><label>نوع المنتج<input name="productType" maxLength={160} defaultValue={value?.productType ?? ""} /></label><label>عنوان بطاقة العرض<input name="offerLabel" maxLength={160} defaultValue={value?.offerLabel ?? ""} /></label><label>بطاقة العرض للأصناف المخفضة<select name="offerEnabled" defaultValue={value?.offerEnabled === false ? "no" : "yes"}><option value="yes">إظهار</option><option value="no">إخفاء</option></select></label><button type="submit" disabled={pending} className="btn btn-primary">حفظ العرض</button><p role="status">{status}</p></form></details>;
}
