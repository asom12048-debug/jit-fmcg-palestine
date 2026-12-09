"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { finishPasswordReset, requestPasswordReset, type RecoveryState } from "@/app/(auth)/password-recovery-actions";

const initialState: RecoveryState = { kind: "idle", message: "" };

export function PasswordRecoveryForm({ reset = false }: { reset?: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [state, action, pending] = useActionState<RecoveryState, FormData>(reset ? finishPasswordReset : requestPasswordReset, initialState);
  useEffect(() => {
    if (!reset) return;
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    setToken(value && /^[a-f0-9]{64}$/.test(value) ? value : "");
    if (value) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [reset]);
  const done = reset && state.kind === "success";
  return <main className="login-page hasad-login" dir="rtl">
    <section className="login-intro hasad-login-intro"><div className="hasad-login-brand"><span aria-hidden="true" /><strong>حصاد للأعمال</strong></div><h1>{reset ? "تعيين كلمة مرور جديدة" : "استعادة كلمة المرور"}</h1></section>
    <section className="login-panel" aria-label="استعادة الحساب"><div className="login-card">
      {state.message && <p role={state.kind === "error" ? "alert" : "status"}>{state.message}</p>}
      {!done && reset && token === "" && <p role="alert">ما في رابط صالح. اطلب رابطًا جديدًا أو أعد فتح رابط البريد.</p>}
      {!done && (!reset || token) && <form action={action} aria-busy={pending}>
        {reset ? <><input type="hidden" name="token" value={token ?? ""} /><div><label htmlFor="new-password">كلمة المرور الجديدة</label><input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} /></div><div><label htmlFor="confirm-password">تأكيد كلمة المرور</label><input id="confirm-password" name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={72} /></div></> : <div><label htmlFor="recovery-email">البريد الإلكتروني</label><input id="recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>}
        <button className="btn btn-primary login-submit" type="submit" disabled={pending}>{pending ? "جارٍ المعالجة…" : reset ? "تغيير كلمة المرور" : "إرسال رابط الاستعادة"}</button>
      </form>}
      {reset && !done && <p><Link href="/forgot-password">طلب رابط جديد</Link></p>}
      <Link href="/login">العودة لتسجيل الدخول</Link>
    </div></section>
  </main>;
}
