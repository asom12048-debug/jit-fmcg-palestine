"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import "./hasad-login.css";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", { email: form.get("email"), password: form.get("password"), redirect: false });
      if (!result || result.error) {
        const message = "تعذر تسجيل الدخول. تحقق من اسم الدخول وكلمة المرور، أو فعّل حساب المحل إذا استلمت بيانات مؤقتة.";
        setError(message); toast.error(message); return;
      }
      const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
      const destination = callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") && !callbackUrl.includes("\\") ? new URL(callbackUrl, window.location.origin) : null;
      window.location.assign(destination?.origin === window.location.origin ? destination.href : "/");
    } catch {
      const message = "تعذر الاتصال بالخدمة الآن. حاول مرة ثانية بعد لحظات.";
      setError(message); toast.error(message);
    } finally { setLoading(false); }
  }
  return <main className="login-page hasad-login" dir="rtl">
    <section className="login-intro hasad-login-intro" aria-labelledby="hasad-login-title"><div className="hasad-login-brand"><span aria-hidden="true"/><strong>حصاد للأعمال</strong></div><h1 id="hasad-login-title">بوابة توريد الجملة</h1><p>لأصحاب السوبر ماركت والمتاجر</p></section>
    <section className="login-panel" aria-label="تسجيل الدخول"><form onSubmit={submit} className="login-card" aria-busy={loading}>
      <div><h2>تسجيل الدخول</h2><p className="login-help">استخدم رقم الجوال أو البريد المسجّل. إذا سلّمك المندوب بيانات مؤقتة، اختر تفعيل حساب محل أولًا.</p></div>{error && <div className="login-error" role="alert">{error}</div>}
      <div><label htmlFor="email">رقم الجوال أو البريد الإلكتروني</label><input id="email" name="email" type="text" dir="ltr" autoComplete="username" maxLength={254} required disabled={loading} /></div>
      <div><label htmlFor="password">كلمة المرور</label><div className="hasad-password"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required disabled={loading} placeholder="كلمة المرور"/><button type="button" aria-controls="password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "إخفاء" : "إظهار"}</button></div></div>
      <button type="submit" disabled={loading} className="btn btn-primary login-submit">{loading ? <><span className="login-spinner" aria-hidden="true"/> جارٍ التحقق...</> : "تسجيل الدخول"}</button>
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}><Link href="/register">إنشاء حساب تاجر</Link><Link href="/activate-shop">تفعيل حساب محل</Link><Link href="/forgot-password">نسيت كلمة المرور؟</Link></div><p className="login-security">حسابات خاصة للتجار وفريق التشغيل.</p>
    </form></section>
  </main>;
}
