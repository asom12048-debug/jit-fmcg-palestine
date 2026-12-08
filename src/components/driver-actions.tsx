"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { driverDeliveryErrorMessage } from "@/lib/operation-error-messages";

export function Deliver({ orderId, amount }: { orderId: string; amount: string }) {
  const [loading, setLoading] = useState(false);
  const idempotencyKey = useRef(crypto.randomUUID());
  async function confirmDelivery() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/driver/confirm-delivery", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, cashCollected: Number(amount), idempotencyKey: idempotencyKey.current }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) { toast.error(driverDeliveryErrorMessage(body)); return; }
      idempotencyKey.current = crypto.randomUUID();
      toast.success("تم توثيق التسليم والتحصيل بنجاح");
      window.location.reload();
    } catch { toast.error("الاتصال غير متاح حاليًا. لم تُسجل العملية، ويمكنك إعادة المحاولة بأمان."); } finally { setLoading(false); }
  }
  return <button type="button" onClick={confirmDelivery} disabled={loading} className="btn btn-primary driver-confirm">{loading ? <><span className="login-spinner" aria-hidden="true"/> جارٍ التوثيق...</> : "تأكيد التسليم والتحصيل"}</button>;
}
