"use client";

import { useId, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { driverDeliveryErrorMessage } from "@/lib/operation-error-messages";

export function Deliver({ orderId, amount }: { orderId: string; amount: string }) {
  const [mode, setMode] = useState<"signature" | "legacy" | null>(null);
  const [loading, setLoading] = useState(false);
  const [ink, setInk] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const busy = useRef(false);
  const pending = useRef<string | null>(null);
  const hint = useId();

  async function open() {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError("");
    try {
      const response = await fetch(`/api/driver/confirm-delivery?${new URLSearchParams({ orderId })}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok || typeof body.data?.supportsProof !== "boolean") { setError(driverDeliveryErrorMessage(body)); return; }
      setMode(body.data.supportsProof ? "signature" : "legacy");
    } catch { setError("تعذّر فتح نموذج التسليم. تحقق من الاتصال وحاول مجددًا."); }
    finally { busy.current = false; setLoading(false); }
  }

  function draw(event: PointerEvent<HTMLCanvasElement>, start: boolean) {
    if (busy.current || pending.current || (start ? pointer.current !== null || event.button !== 0 : pointer.current !== event.pointerId)) return;
    const surface = event.currentTarget;
    const context = surface.getContext("2d");
    if (!context) return;
    const bounds = surface.getBoundingClientRect();
    const x = Math.max(0, Math.min(surface.width, (event.clientX - bounds.left) * surface.width / bounds.width));
    const y = Math.max(0, Math.min(surface.height, (event.clientY - bounds.top) * surface.height / bounds.height));
    if (start) {
      surface.setPointerCapture(event.pointerId);
      pointer.current = event.pointerId;
      context.beginPath(); context.moveTo(x, y);
    } else {
      context.lineWidth = 3; context.lineCap = "round"; context.lineJoin = "round"; context.strokeStyle = "#172033";
      context.lineTo(x, y); context.stroke(); context.beginPath(); context.moveTo(x, y); setInk(true);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !mode) return;
    if (!pending.current) {
      const name = recipient.trim();
      if (mode === "signature" && (name.length < 2 || !ink || !canvas.current)) { setError("أدخل اسم المستلم واطلب منه التوقيع قبل التأكيد."); return; }
      const proof = mode === "signature" ? { recipientName: name, signatureData: canvas.current!.toDataURL("image/png") } : undefined;
      pending.current = JSON.stringify({ orderId, cashCollected: Number(amount), idempotencyKey: crypto.randomUUID(), proof });
    }
    busy.current = true; setLoading(true); setError("");
    try {
      const response = await fetch("/api/driver/confirm-delivery", { method: "POST", headers: { "content-type": "application/json" }, body: pending.current });
      const body = await response.json();
      if (response.ok && body.ok === true) {
        toast.success(mode === "signature" ? "تم حفظ التوقيع وتأكيد التسليم والتحصيل" : "تم تأكيد التسليم والتحصيل دون توقيع");
        window.location.reload(); return;
      }
      if (response.status < 500 && body.ok === false && !uncertain) pending.current = null;
      else setUncertain(true);
      setError(body.error?.code === "DELIVERY_PROOF_REQUIRED" ? "إثبات التسليم مطلوب. أعد فتح النموذج." : driverDeliveryErrorMessage(body));
    } catch {
      setUncertain(true);
      setError("ما قدرنا نتحقق من النتيجة. أعد إرسال نفس التأكيد دون تغيير التوقيع أو المبلغ.");
    } finally { busy.current = false; setLoading(false); }
  }

  return <div>
    {!mode ? <button type="button" className="btn btn-primary driver-confirm" disabled={loading} onClick={open}>{loading ? "جارٍ فتح النموذج…" : "فتح تأكيد التسليم"}</button> : <form onSubmit={submit} aria-busy={loading}>
      <p>المبلغ المحصّل: <bdi>{amount}</bdi> شيكل</p>
      {mode === "signature" ? <fieldset disabled={loading || uncertain}>
        <legend>إثبات استلام الطلب</legend>
        <label>اسم المستلم<input value={recipient} onChange={event => setRecipient(event.target.value)} minLength={2} maxLength={100} required /></label>
        <p id={hint}>اطلب من المستلم التوقيع داخل المربع بعد استلام كامل الطلب.</p>
        <canvas ref={canvas} width={480} height={180} aria-label="مساحة توقيع المستلم" aria-describedby={hint} style={{ display: "block", width: "100%", maxWidth: 480, height: "auto", background: "#fff", border: "1px solid #64748b", touchAction: "none" }} onPointerDown={event => draw(event, true)} onPointerMove={event => draw(event, false)} onLostPointerCapture={() => { pointer.current = null; }} />
        <button type="button" className="btn btn-secondary" disabled={!ink} onClick={() => { canvas.current?.getContext("2d")?.clearRect(0, 0, 480, 180); setInk(false); }}>مسح التوقيع</button>
      </fieldset> : <p>هذا الطلب غير مرتبط برحلة مستودع. سيُسجّل التحصيل دون توقيع.</p>}
      <button type="submit" disabled={loading} className="btn btn-primary driver-confirm">{loading ? "جارٍ التأكيد…" : uncertain ? "إعادة إرسال نفس التأكيد" : "تأكيد التسليم والتحصيل"}</button>
      <button type="button" disabled={loading || uncertain} className="btn btn-secondary" onClick={() => { setMode(null); setInk(false); setRecipient(""); setError(""); }}>إلغاء</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
