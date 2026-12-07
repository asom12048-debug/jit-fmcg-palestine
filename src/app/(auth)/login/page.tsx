"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const result = await signIn("credentials", {
        email: form.get("email"),
        password: form.get("password"),
        redirect: false,
      });

      if (!result || result.error) {
        const message = "تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور ثم حاول مجددًا.";
        setError(message);
        toast.error(message);
        return;
      }

      const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
      window.location.assign(callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/");
    } catch {
      const message = "تعذر الاتصال بالخدمة الآن. لم يتم إرسال طلب دخول مكرر، ويمكنك المحاولة بعد لحظات.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-intro" aria-labelledby="login-title">
        <div className="login-brand"><span aria-hidden="true">J</span><strong>JIT فلسطين</strong></div>
        <p className="eyebrow">منصة العمليات والتوزيع</p>
        <h1 id="login-title">كل حركة موثقة، من المستودع حتى التحصيل.</h1>
        <p>ادخل إلى مساحة العمل المخصصة لدورك لإدارة الطلبات والمخزون والرحلات والتسويات ضمن سلسلة تشغيل واحدة.</p>
        <ul className="login-features">
          <li><span aria-hidden="true">✓</span> صلاحيات حسب الدور ومساحة العمل</li>
          <li><span aria-hidden="true">✓</span> تتبع تشغيلي ومالي قابل للمراجعة</li>
          <li><span aria-hidden="true">✓</span> واجهة عربية متجاوبة ومهيأة للعمل اليومي</li>
        </ul>
      </section>

      <section className="login-panel" aria-label="تسجيل الدخول">
        <form onSubmit={submit} className="login-card" aria-busy={loading}>
          <div>
            <p className="eyebrow">مرحبًا بعودتك</p>
            <h2>تسجيل الدخول</h2>
            <p className="login-help">استخدم بيانات حسابك المعتمدة للوصول إلى لوحة العمل.</p>
          </div>

          {error && <div className="login-error" role="alert">{error}</div>}

          <div>
            <label htmlFor="email">البريد الإلكتروني</label>
            <input id="email" name="email" type="email" autoComplete="username" inputMode="email" required disabled={loading} placeholder="name@example.com" />
          </div>
          <div>
            <label htmlFor="password">كلمة المرور</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required disabled={loading} placeholder="أدخل كلمة المرور" />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary login-submit">
            {loading ? <><span className="login-spinner" aria-hidden="true"/> جارٍ التحقق...</> : "دخول آمن"}
          </button>
          <p className="login-security">لن نطلب منك مشاركة كلمة المرور مع أي موظف.</p>
        </form>
      </section>
    </main>
  );
}
