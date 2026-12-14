"use server";

import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { makeResetLink, resetLifetimeMinutes, resetTokenPattern, validResetPassword } from "@/lib/password-reset-policy";
import { consumePasswordReset, issuePasswordReset, takeResetBudget } from "@/lib/password-reset-store";

export type RecoveryState = { kind: "idle" | "success" | "error"; message: string };
const accepted: RecoveryState = { kind: "success", message: "إذا كان البريد مرتبطًا بحساب وكان الإرسال متاحًا، رح يوصلك رابط الاستعادة. افحص البريد غير المرغوب فيه أيضًا." };
const unavailable: RecoveryState = { kind: "error", message: "استعادة كلمة المرور غير متاحة مؤقتًا. حاول لاحقًا أو تواصل مع فريق الدعم." };
const RESEND_EMAILS_URL = "https:" + "//api.resend.com/emails";

function mailConfig() {
  const key = process.env.PASSWORD_RESET_RESEND_API_KEY?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  const origin = process.env.PASSWORD_RESET_ORIGIN?.trim();
  if (!key || !from || !origin) return null;
  try { makeResetLink(origin, "0".repeat(64)); } catch { return null; }
  return { key, from, origin };
}

async function sendRecoveryMail(config: NonNullable<ReturnType<typeof mailConfig>>, to: string, subject: string, text: string) {
  const response = await fetch(RESEND_EMAILS_URL, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(2500),
    headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error("Password recovery mail rejected");
}

export async function requestPasswordReset(_previous: RecoveryState, data: FormData): Promise<RecoveryState> {
  const email = z.string().trim().toLowerCase().max(254).email().safeParse(data.get("email"));
  if (!email.success) return { kind: "error", message: "أدخل بريدًا إلكترونيًا صحيحًا." };
  const config = mailConfig();
  if (!config) return unavailable;
  const started = performance.now();
  try {
    if (await takeResetBudget("request")) {
      const address = email.data;
      const token = await issuePasswordReset(address);
      if (token) await sendRecoveryMail(config, address, "استعادة كلمة المرور | حصاد للأعمال", `لتعيين كلمة مرور جديدة، افتح الرابط التالي. الرابط صالح لمدة ${resetLifetimeMinutes} دقيقة ويُستخدم مرة واحدة.\n\n${makeResetLink(config.origin, token)}\n\nإذا ما طلبت الاستعادة، تجاهل الرسالة.`);
    }
  } catch { console.error("Password recovery delivery failed"); }
  const remaining = 3000 - (performance.now() - started);
  if (remaining > 0) await delay(remaining);
  return accepted;
}

export async function finishPasswordReset(_previous: RecoveryState, data: FormData): Promise<RecoveryState> {
  const password = data.get("password");
  const token = data.get("token");
  if (!validResetPassword(password, data.get("confirmation"))) return { kind: "error", message: "استخدم كلمة مرور مطابقة في الحقلين، لا تقل عن 12 حرفًا ولا تتجاوز 72 بايت." };
  if (typeof token !== "string" || !resetTokenPattern.test(token)) return { kind: "error", message: "رابط الاستعادة غير صالح. اطلب رابطًا جديدًا." };
  try {
    if (!(await takeResetBudget("complete"))) return unavailable;
    const email = await consumePasswordReset(token, password);
    if (!email) return { kind: "error", message: "الرابط منتهي أو استُخدم من قبل. اطلب رابطًا جديدًا." };
    const config = mailConfig();
    if (config) {
      try { await sendRecoveryMail(config, email, "تم تغيير كلمة المرور | حصاد للأعمال", "تم تغيير كلمة مرور حسابك. إذا لم تطلب هذا التغيير، تواصل مع فريق الدعم فورًا."); }
      catch { console.error("Password recovery confirmation delivery failed"); }
    }
    return { kind: "success", message: "تم تغيير كلمة المرور. سجّل دخولك بكلمة المرور الجديدة." };
  } catch { console.error("Password recovery update failed"); return unavailable; }
}
