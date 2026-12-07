"use client";

import { useState } from "react";
import { toast } from "sonner";
import { apiErrorCode } from "@/lib/api-response";

export function Deliver({ orderId, amount }: { orderId: string; amount: string }) {
  const [loading, setLoading] = useState(false);
  async function confirmDelivery() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/driver/confirm-delivery", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, cashCollected: Number(amount) }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = apiErrorCode(body);
        const message = code === "ORDER_NOT_ASSIGNED" ? "الطلب غير معين لهذه الوردية." : code === "ORDER_OR_SHIFT_CLOSED" ? "الطلب أو الوردية لم يعودا مفتوحين." : code === "CASH_MUST_EQUAL_COD" ? "المبلغ المحصل يجب أن يطابق المبلغ المطلوب." : code === "DELIVERY_ALREADY_CREDITED" ? "تم توثيق هذا التسليم سابقًا." : "تعذر تأكيد التسليم. تحقق من الاتصال وحاول مجددًا.";
        toast.error(message);
        return;
      }
      toast.success("تم توثيق التسليم والتحصيل بنجاح");
      window.location.reload();
    } catch { toast.error("الاتصال غير متاح حاليًا. لم تُسجل العملية، ويمكنك إعادة المحاولة بأمان."); } finally { setLoading(false); }
  }
  return <button type="button" onClick={confirmDelivery} disabled={loading} className="btn btn-primary driver-confirm">{loading ? <><span className="login-spinner" aria-hidden="true"/> جارٍ التوثيق...</> : "تأكيد التسليم والتحصيل"}</button>;
}
