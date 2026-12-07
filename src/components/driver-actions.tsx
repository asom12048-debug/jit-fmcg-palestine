"use client";

import { useState } from "react";
import { toast } from "sonner";

export function Deliver({ orderId, amount }: { orderId: string; amount: string }) {
  const [loading, setLoading] = useState(false);

  async function confirmDelivery() {
    if (loading) return;
    setLoading(true);

    try {
      const response = await fetch("/api/driver/confirm-delivery", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId, cashCollected: Number(amount) }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        toast.error(body?.error || "تعذر تأكيد التسليم. تحقق من الاتصال وحاول مجددًا.");
        return;
      }

      toast.success("تم توثيق التسليم والتحصيل بنجاح");
      window.location.reload();
    } catch {
      toast.error("الاتصال غير متاح حاليًا. لم تُسجل العملية، ويمكنك إعادة المحاولة بأمان.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button type="button" onClick={confirmDelivery} disabled={loading} className="btn btn-primary driver-confirm">
      {loading ? <><span className="login-spinner" aria-hidden="true"/> جارٍ التوثيق...</> : "تأكيد التسليم والتحصيل"}
    </button>
  );
}
