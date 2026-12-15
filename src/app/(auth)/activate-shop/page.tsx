"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ZawadaAuthHero } from "@/components/zawada-auth-hero";
import { activateFieldShop } from "./actions";

export default function ActivateShopPage() {
 const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [status, setStatus] = useState("");
 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); if (busy || done) return;
  const data = new FormData(event.currentTarget);
  const password = String(data.get("password") ?? "");
  if (password !== data.get("repeat")) { setStatus("كلمتا المرور غير متطابقتين."); return; }
  setBusy(true); setStatus("");
  try { const ok = await activateFieldShop(String(data.get("email") ?? "").trim().toLowerCase(), String(data.get("temporary") ?? "").trim(), password); setDone(ok); setStatus(ok ? "تم تفعيل حسابك. سجّل الدخول بكلمة المرور الجديدة." : "تعذّر التفعيل. تحقق من البيانات أو استرجع الحساب برقم الجوال."); }
  catch { setStatus("تعذّر التفعيل الآن."); } finally { setBusy(false); }
 }
 return (
  <main className="login-page hasad-login auth-flow-page" dir="rtl">
   <ZawadaAuthHero title="تفعيل حساب محل" description="استخدم بيانات التفعيل التي أعطاك إياها المندوب، ثم اختر كلمة مرور خاصة فيك." />
   <section className="login-panel auth-flow-panel" aria-label="تفعيل حساب محل">
    <div className="login-card auth-flow-card">
     {!done && <form className="auth-flow-form" onSubmit={submit}>
      <label>اسم الدخول من المندوب<input type="email" name="email" autoComplete="username" dir="ltr" required maxLength={100} /></label>
      <label>كلمة التفعيل المؤقتة<input name="temporary" type="password" autoComplete="off" required minLength={32} maxLength={32} /></label>
      <label>كلمة المرور الجديدة<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <label>إعادة كلمة المرور<input name="repeat" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "جارٍ التفعيل…" : "فعّل الحساب"}</button>
     </form>}
     <p role="status" aria-live="polite">{status}</p>
     <p className="auth-flow-links"><Link href="/login">تسجيل الدخول</Link><Link href="/forgot-password">نسيت كلمة المرور؟</Link></p>
    </div>
   </section>
  </main>
 );
}
