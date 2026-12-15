"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { registerRetailer, requestRetailerCode, resetRetailerPassword } from "@/app/(auth)/retailer-account-actions";
import { normalizeRetailerPhone } from "@/lib/retailer-phone";
import { FormGrid, FormSurface } from "@/components/ui/forms-tables";
import { ZawadaAuthHero } from "@/components/zawada-auth-hero";

export function RetailerAccountForm({ purpose }: { purpose: "register" | "reset" }) {
  const registration = purpose === "register";
  const [phone, setPhone] = useState(""); const [token, setToken] = useState(""); const [smsConsent, setSmsConsent] = useState(false);
  const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [gpsBusy, setGpsBusy] = useState(false);
  const [status, setStatus] = useState(""); const [gpsStatus, setGpsStatus] = useState("");
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null);
  function locate(){if(!navigator.geolocation){setGpsStatus("تحديد الموقع غير متاح في هذا المتصفح.");return}setGps(null);setGpsBusy(true);setGpsStatus("جارٍ تحديد موقع المحل…");navigator.geolocation.getCurrentPosition(({coords})=>{setGps({latitude:coords.latitude,longitude:coords.longitude});setGpsBusy(false);setGpsStatus(`تم تحديد الموقع. الدقة التقريبية ${Math.round(coords.accuracy)} متر.`)},error=>{setGpsBusy(false);setGpsStatus(error.code===1?"اسمح بتحديد الموقع من إعدادات المتصفح وحاول مجددًا.":"تعذّر تحديد الموقع. تأكد من تشغيل GPS وحاول من داخل المحل.")},{enableHighAccuracy:true,maximumAge:0,timeout:15000})}
  async function send(){if(busy||!smsConsent)return;setToken("");setBusy(true);setStatus("");try{const result=await requestRetailerCode(purpose,phone);if(result.ok){setToken(result.token);setStatus("إذا كان الرقم مؤهلًا لهذه العملية، سيصلك كود برسالة نصية.")}else setStatus(result.message)}catch{setStatus("تعذر الاتصال بخدمة الرسائل. حاول مجددًا.")}finally{setBusy(false)}}
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(busy||done||!token||!smsConsent)return;const data=new FormData(event.currentTarget);const text=(key:string)=>String(data.get(key)??"");const password=text("password");const code=text("code");if(password!==text("passwordAgain")){setStatus("كلمتا المرور غير متطابقتين.");return}if(registration&&!gps){setGpsStatus("حدد موقع المحل قبل إنشاء الحساب.");return}setBusy(true);setStatus("");try{const result=registration?await registerRetailer({name:text("name"),shopName:text("shopName"),city:text("city"),zone:text("zone"),address:text("address"),...gps,password},phone,token,code):await resetRetailerPassword(phone,token,code,password);if(!result.ok){setStatus(result.message);return}setDone(true);setToken("");if(!registration){setStatus("تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.");return}setStatus("تم إنشاء الحساب. جارٍ تسجيل الدخول…");const login=await signIn("credentials",{email:normalizeRetailerPhone(phone)??phone,password,redirect:false});if(login?.ok&&!login.error)window.location.assign("/retailer");else setStatus("تم إنشاء الحساب. سجّل الدخول باستخدام رقم الجوال وكلمة المرور.")}catch{setStatus("تعذّر إكمال العملية. إذا تم إنشاء الحساب، جرّب تسجيل الدخول.")}finally{setBusy(false)}}
  return (
    <main className="login-page hasad-login auth-flow-page" dir="rtl">
      <ZawadaAuthHero
        title={registration ? "إنشاء حساب تاجر" : "نسيت كلمة المرور؟"}
        description={registration
          ? "أكّد رقم جوالك وأدخل بيانات المحل. استخدم الرقم نفسه لتسجيل الدخول لاحقًا."
          : "أدخل رقم الجوال المؤكّد على حساب التاجر لاسترجاع كلمة المرور."}
      />
      <section className="login-panel auth-flow-panel" aria-label={registration ? "إنشاء حساب تاجر" : "استعادة كلمة المرور"}>
        <form className="auth-flow-form" onSubmit={submit} aria-busy={busy}>
          <FormSurface className="login-card auth-flow-card">
            <label>رقم الجوال<input type="tel" dir="ltr" autoComplete="tel" maxLength={40} value={phone} onChange={event => { setPhone(event.target.value); setToken(""); setStatus(""); }} disabled={busy || done} required /></label>
            <label className="check-field"><input type="checkbox" checked={smsConsent} onChange={event => { setSmsConsent(event.target.checked); if (!event.target.checked) setToken(""); }} disabled={busy || done} />أوافق على استلام رسالة التحقق على هذا الرقم.</label>
            <button type="button" className="btn btn-secondary" onClick={() => void send()} disabled={busy || done || !smsConsent || !normalizeRetailerPhone(phone)}>{token ? "إعادة إرسال الكود" : "إرسال الكود"}</button>
            {token && <label>كود التحقق<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" minLength={4} maxLength={10} required /></label>}
            {registration && !done && <fieldset disabled={busy}>
              <legend>بيانات المحل</legend>
              <FormGrid>
                <label>الاسم الرباعي<input name="name" autoComplete="name" maxLength={120} required /></label>
                <label>اسم المحل التجاري<input name="shopName" autoComplete="organization" minLength={2} maxLength={120} required /></label>
                <label>المدينة<input name="city" minLength={2} maxLength={80} required /></label>
                <label>المنطقة أو الحي<input name="zone" minLength={2} maxLength={80} required /></label>
              </FormGrid>
              <label>وصف مكان المحل<textarea name="address" rows={3} minLength={5} maxLength={400} placeholder="الشارع وأقرب معلم معروف" required /></label>
              <p className="field-help">حدّد الموقع وأنت بالمحل. يظهر الموقع للإدارة والسائق المكلّف بطلبك للتوصيل.</p>
              <button type="button" className="btn btn-secondary" onClick={locate} disabled={gpsBusy}>{gps ? "إعادة تحديد موقع المحل" : "تحديد موقع المحل (GPS)"}</button>
              <p role="status" aria-live="polite">{gpsStatus}</p>
            </fieldset>}
            {!done && <>
              <FormGrid>
                <label>{registration ? "كلمة المرور" : "كلمة المرور الجديدة"}<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required disabled={busy} /></label>
                <label>تأكيد كلمة المرور<input name="passwordAgain" type="password" autoComplete="new-password" minLength={10} maxLength={72} required disabled={busy} /></label>
              </FormGrid>
              <button type="submit" className="btn btn-primary" disabled={busy || !token || (registration && (!gps || gpsBusy))}>{registration ? "تأكيد الكود وإنشاء الحساب" : "تأكيد الكود وحفظ كلمة المرور"}</button>
            </>}
            <p role="status" aria-live="polite">{status}</p>
            <Link href="/login">الرجوع لتسجيل الدخول</Link>
          </FormSurface>
        </form>
      </section>
    </main>
  );
}
