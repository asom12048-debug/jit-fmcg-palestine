"use client";

import { useState } from "react";
import { toast } from "sonner";

type PricingValues = {
  id: string;
  wholesalePrice: string;
  discountPercentage: string;
  cashbackPercentage: string;
};

export function PricingForm({ p, admin }: { p: PricingValues; admin: boolean }) {
  const [values, setValues] = useState({ ...p });
  const [loading, setLoading] = useState(false);

  function update(field: keyof Omit<PricingValues, "id">, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function save() {
    if (!admin || loading) return;
    const price = Number(values.wholesalePrice);
    const discount = Number(values.discountPercentage);
    const cashback = Number(values.cashbackPercentage);

    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(discount) || discount < 0 || discount > 100 || !Number.isFinite(cashback) || cashback < 0 || cashback > 100) {
      toast.error("تحقق من السعر، ويجب أن تكون نسب الخصم والكاش باك بين 0 و100.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/admin/products/${p.id}/pricing`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        toast.error(body?.error || "تعذر تحديث التسعير. راجع الصلاحيات والقيم المدخلة.");
        return;
      }
      toast.success("تم تحديث التسعير وحفظ القيم الجديدة");
    } catch {
      toast.error("تعذر الاتصال بالخدمة. لم يتم حفظ أي تغيير.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pricing-form">
      <label><span>سعر الجملة</span><input aria-label="سعر الجملة" type="number" min="0" step="0.01" disabled={!admin || loading} value={values.wholesalePrice} onChange={(e) => update("wholesalePrice", e.target.value)} /></label>
      <label><span>الخصم %</span><input aria-label="نسبة الخصم" type="number" min="0" max="100" step="0.01" disabled={!admin || loading} value={values.discountPercentage} onChange={(e) => update("discountPercentage", e.target.value)} /></label>
      <label><span>الكاش باك %</span><input aria-label="نسبة الكاش باك" type="number" min="0" max="100" step="0.01" disabled={!admin || loading} value={values.cashbackPercentage} onChange={(e) => update("cashbackPercentage", e.target.value)} /></label>
      {admin ? <button type="button" onClick={save} disabled={loading} className="btn btn-primary pricing-save">{loading ? "جارٍ الحفظ..." : "حفظ التسعير"}</button> : <p className="pricing-readonly">عرض فقط. تعديل التسعير متاح للمدير.</p>}
    </div>
  );
}
