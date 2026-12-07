"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function WarehouseCreateForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(formData: FormData) {
    setBusy(true); setMessage("");
    const body = Object.fromEntries(formData);
    const response = await fetch("/api/admin/warehouse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    setBusy(false);
    if (!response.ok) return setMessage(result.error === "DUPLICATE_WAREHOUSE" ? "رمز المستودع مستخدم مسبقًا" : "تعذر حفظ المستودع. تحقق من الحقول.");
    setMessage("تم إنشاء المستودع ومناطق التشغيل الأساسية بنجاح.");
    (document.getElementById("warehouse-create") as HTMLFormElement)?.reset();
    router.refresh();
  }

  return <form id="warehouse-create" className="warehouse-form" action={submit}>
    <div><label htmlFor="warehouse-code">رمز المستودع</label><input id="warehouse-code" name="code" required maxLength={20} placeholder="NBL-01" dir="ltr" /></div>
    <div><label htmlFor="warehouse-name">اسم المستودع</label><input id="warehouse-name" name="name" required maxLength={100} placeholder="مستودع نابلس المركزي" /></div>
    <div><label htmlFor="warehouse-city">المدينة</label><input id="warehouse-city" name="city" required maxLength={80} placeholder="نابلس" /></div>
    <div><label htmlFor="warehouse-address">العنوان التفصيلي</label><input id="warehouse-address" name="address" maxLength={250} placeholder="المنطقة الصناعية، الشارع..." /></div>
    <div className="warehouse-form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? "جارٍ الحفظ..." : "إنشاء المستودع"}</button><span aria-live="polite">{message}</span></div>
  </form>;
}
