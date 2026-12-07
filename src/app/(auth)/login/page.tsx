"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      toast.error("بيانات الدخول غير صحيحة");
      return;
    }
    const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
    window.location.assign(callbackUrl?.startsWith("/") ? callbackUrl : "/");
  }

  return (
    <main className="min-h-screen grid place-items-center p-4 bg-gradient-to-br from-emerald-50 to-slate-100">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4">
        <div>
          <p className="text-emerald-700 font-bold">JIT فلسطين</p>
          <h1 className="text-3xl font-black">تسجيل الدخول</h1>
        </div>
        <input name="email" type="email" required className="input" placeholder="البريد الإلكتروني" />
        <input name="password" type="password" required minLength={8} className="input" placeholder="كلمة المرور" />
        <button disabled={loading} className="btn btn-primary w-full">
          {loading ? "جاري الدخول..." : "دخول"}
        </button>
        <p className="text-xs text-slate-500">كلمة مرور الحسابات التجريبية: 12345678</p>
      </form>
    </main>
  );
}
