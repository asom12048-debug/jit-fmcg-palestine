"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function DriverDeposit({ shiftId, cashInHand }: { shiftId: string; cashInHand: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [receiptImageUrl, setReceiptImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const numericAmount = Number(amount);
  const valid = Number.isFinite(numericAmount) && numericAmount > 0 && numericAmount <= cashInHand && /^https?:\/\//i.test(receiptImageUrl.trim());

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/driver/atm-deposit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shiftId, amount: numericAmount, receiptImageUrl: receiptImageUrl.trim() }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        const message = result.error === "SHIFT_NOT_OPEN" ? "الوردية لم تعد مفتوحة. حدّث الصفحة قبل المتابعة." : result.error === "DEPOSIT_EXCEEDS_CASH" ? "مبلغ الإيداع أكبر من النقد المتوقع في اليد." : "تعذر تسجيل الإيداع. راجع المبلغ ورابط الإيصال.";
        toast.error(message);
        return;
      }
      toast.success("تم تسجيل الإيداع وتحديث النقد في اليد");
      setAmount(""); setReceiptImageUrl(""); setOpen(false); router.refresh();
    } catch {
      toast.error("تعذر الاتصال بالخدمة. لم يتم تسجيل الإيداع ويمكن إعادة المحاولة بأمان.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return <button type="button" className="btn btn-secondary driver-deposit-open" disabled={cashInHand <= 0} onClick={() => setOpen(true)}>تسجيل إيداع ATM</button>;

  return <form className="driver-deposit-form" onSubmit={submit}>
    <div className="driver-deposit-heading"><div><p className="eyebrow">حركة مالية</p><h3>تسجيل إيداع ATM</h3></div><button type="button" className="icon-button" aria-label="إغلاق نموذج الإيداع" disabled={loading} onClick={() => setOpen(false)}>×</button></div>
    <p>سجّل المبلغ المودع ورابط صورة الإيصال. سيُخصم المبلغ من النقد المتوقع في يدك بعد اعتماد العملية.</p>
    <div className="driver-deposit-fields"><div><label htmlFor="deposit-amount">مبلغ الإيداع</label><input id="deposit-amount" type="number" min="0.01" max={cashInHand} step="0.01" value={amount} disabled={loading} onChange={(event) => setAmount(event.target.value)} placeholder="0.00"/><small>الحد الأقصى الحالي: {cashInHand.toLocaleString("ar-PS", { minimumFractionDigits: 2 })}</small></div><div><label htmlFor="deposit-receipt">رابط صورة الإيصال</label><input id="deposit-receipt" type="url" inputMode="url" value={receiptImageUrl} disabled={loading} onChange={(event) => setReceiptImageUrl(event.target.value)} placeholder="<scrubbed-url-domain>..."/><small>استخدم رابطًا آمنًا لصورة إيصال الإيداع.</small></div></div>
    {numericAmount > cashInHand && <div className="inline-alert danger" role="alert">المبلغ يتجاوز النقد المتوقع في اليد.</div>}
    <div className="driver-deposit-actions"><button type="button" className="btn btn-ghost" disabled={loading} onClick={() => setOpen(false)}>إلغاء</button><button type="submit" className="btn btn-primary" disabled={!valid || loading}>{loading ? "جارٍ تسجيل الإيداع..." : "تأكيد تسجيل الإيداع"}</button></div>
  </form>;
}
