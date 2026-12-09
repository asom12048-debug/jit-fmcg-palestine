"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { apiErrorCode } from "@/lib/api-response";

export function ReceivablePaymentForm({ orderId }: { orderId: string }) {
 const router = useRouter();
 const inFlight = useRef(false);
 const attempt = useRef<{ key: string; payload: string } | null>(null);
 const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (inFlight.current) return;
  const form = event.currentTarget;
  const data = new FormData(form);
  if (data.get("received") !== "on") return;
  const details = { orderId, amount: String(data.get("amount") ?? "").trim(), method: data.get("method"), reference: String(data.get("reference") ?? "").trim() };
  const payload = JSON.stringify(details);
  const id = attempt.current?.payload === payload ? attempt.current.key : crypto.randomUUID();
  attempt.current = { key: id, payload };
  inFlight.current = true;
  setBusy(true);
  setMessage("");
  try {
   const response = await fetch("/api/accountant/receivable-payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...details, id }) });
   const result: unknown = await response.json();
   if (!response.ok) {
    const code = apiErrorCode(result);
    setMessage(code === "PAYMENT_EXCEEDS_BALANCE" ? "الدفعة أكبر من المتبقي الحالي. راجع الرصيد وحاول ثانية." : code === "PAYMENT_CONFLICT" ? "مرجع الإيصال مسجّل لهذا الطلب أو يتعارض مع محاولة سابقة. راجع سجل الدفعات." : code === "RECEIVABLE_REVIEW_REQUIRED" ? "الطلب يحتاج مراجعة قبل تسجيل الدفعة." : "ما تم تأكيد تسجيل الدفعة. تحقّق من البيانات والصلاحية.");
    if (response.status === 409) router.refresh();
    return;
   }
   form.reset();
   attempt.current = null;
   setMessage("تم تسجيل الدفعة.");
   router.refresh();
  } catch { setMessage("تعذّر تأكيد النتيجة. راجع سجل الدفعات أو أعد المحاولة بنفس البيانات."); }
  finally { inFlight.current = false; setBusy(false); }
 }
 return <form className="card shop-ops-fields" onSubmit={submit}><h2>تسجيل دفعة مستلمة</h2><fieldset disabled={busy} className="shop-ops-fields"><legend>بيانات الدفعة</legend><label>المبلغ (شيكل)<input name="amount" inputMode="decimal" dir="ltr" pattern="[0-9]{1,12}([.][0-9]{1,2})?" maxLength={15} required/></label><label>الطريقة<select name="method"><option value="CASH">نقدًا</option><option value="BANK_TRANSFER">تحويل بنكي</option></select></label><label>رقم الإيصال أو مرجع التحويل<input name="reference" minLength={2} maxLength={100} required/></label><label><span><input type="checkbox" name="received" required/> أؤكّد استلام الدفعة.</span></label><div><button className="btn btn-primary" type="submit">{busy ? "جارٍ التسجيل…" : "تسجيل الدفعة"}</button></div></fieldset><p role="status">{message}</p></form>;
}
