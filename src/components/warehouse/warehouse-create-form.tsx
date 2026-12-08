"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiErrorCode, apiErrorMessage } from "@/lib/api-response";

export function WarehouseCreateForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{tone:"success"|"error";text:string}>({tone:"success",text:""});
  async function submit(formData: FormData) {
    if (busy) return;
    setBusy(true); setFeedback({tone:"success",text:""});
    try {
      const response = await fetch("/api/admin/warehouse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(formData)) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { const code = apiErrorCode(result); setFeedback({tone:"error",text:code === "DUPLICATE_WAREHOUSE" ? "رمز المستودع مستخدم مسبقًا." : code === "FORBIDDEN" ? "إنشاء المستودعات متاح للمدير فقط." : code === "VALIDATION_ERROR" ? "تحقق من الحقول المطلوبة وأطوالها." : apiErrorMessage(result, "تعذر حفظ المستودع.")}); return; }
      setFeedback({tone:"success",text:"تم إنشاء المستودع ومناطق التشغيل الأساسية بنجاح."});
      (document.getElementById("warehouse-create") as HTMLFormElement)?.reset(); router.refresh();
    } catch { setFeedback({tone:"error",text:"تعذر الاتصال بالخدمة. لم يتم إنشاء المستودع."}); } finally { setBusy(false); }
  }
  return <form id="warehouse-create" className="warehouse-form" action={submit} aria-busy={busy}><div><label htmlFor="warehouse-code">رمز المستودع</label><input id="warehouse-code" name="code" required maxLength={20} placeholder="NBL-01" dir="ltr" disabled={busy}/></div><div><label htmlFor="warehouse-name">اسم المستودع</label><input id="warehouse-name" name="name" required maxLength={100} placeholder="مستودع نابلس المركزي" disabled={busy}/></div><div><label htmlFor="warehouse-city">المدينة</label><input id="warehouse-city" name="city" required maxLength={80} placeholder="نابلس" disabled={busy}/></div><div><label htmlFor="warehouse-address">العنوان التفصيلي</label><input id="warehouse-address" name="address" maxLength={250} placeholder="المنطقة الصناعية، الشارع..." disabled={busy}/></div><div className="warehouse-form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? "جارٍ الحفظ..." : "إنشاء المستودع"}</button>{feedback.text&&<span className={`form-message ${feedback.tone}`} role={feedback.tone==="error"?"alert":"status"} aria-live="polite">{feedback.text}</span>}</div></form>;
}
