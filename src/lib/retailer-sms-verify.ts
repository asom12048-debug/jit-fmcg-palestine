type Purpose = "register" | "reset";
const TWILIO_VERIFY_ORIGIN = "https:" + "//verify.twilio.com";
function credentials(purpose: Purpose) {
  const { TWILIO_VERIFY_REGISTER_SID: registration, TWILIO_VERIFY_RESET_SID: reset, TWILIO_VERIFY_API_KEY: key, TWILIO_VERIFY_API_SECRET: secret } = process.env;
  if (!/^VA[0-9a-f]{32}$/i.test(registration ?? "") || !/^VA[0-9a-f]{32}$/i.test(reset ?? "") || registration?.toLowerCase() === reset?.toLowerCase() || !/^SK[0-9a-f]{32}$/i.test(key ?? "") || !secret) return null;
  return { service: purpose === "register" ? registration : reset, authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` };
}
export function retailerSmsReady(purpose: Purpose) { return credentials(purpose) !== null; }
async function call(purpose: Purpose, resource: "Verifications" | "VerificationCheck", fields: Record<string, string>) {
  const config = credentials(purpose);
  if (!config) return null;
  const endpoint = new URL(`/v2/Services/${config.service}/${resource}`, TWILIO_VERIFY_ORIGIN);
  const response = await fetch(endpoint.href, { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000), headers: { Authorization: config.authorization, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields) });
  if (!response.ok) return null;
  return await response.json() as { sid?: string; status?: string; to?: string };
}
export async function startRetailerSms(purpose: Purpose, phone: string) {
  const result = await call(purpose, "Verifications", { To: phone, Channel: "sms" });
  return result?.status === "pending" && result.to === phone && /^VE[0-9a-f]{32}$/i.test(result.sid ?? "") ? result.sid ?? null : null;
}
export async function verifyRetailerSms(purpose: Purpose, phone: string, sid: string, code: string) {
  const result = await call(purpose, "VerificationCheck", { VerificationSid: sid, Code: code });
  return result?.status === "approved" && result.to === phone && result.sid === sid;
}
