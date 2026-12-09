import { HttpError } from "@/lib/authorize";
import { exportAccountStatement } from "@/lib/accounting-statement";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export async function GET(request: Request) {
 try {
  const query = new URL(request.url).searchParams;
  const csv = await exportAccountStatement(query.get("store"), query.get("from"), query.get("to"));
  return new Response(csv, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="account-statement.csv"' } });
 } catch (error) {
  const status = error instanceof HttpError ? error.status : 500;
  const message = status === 400 ? "اختَر محلًا وفترة صحيحة لا تتجاوز ٣٦٦ يومًا." : status === 404 ? "المحل غير موجود." : status === 422 ? "الكشف يتجاوز ٥٬٠٠٠ حركة. اختَر فترة أقصر." : status === 401 || status === 403 ? "تصدير الكشف يتطلب صلاحية الحسابات." : "تعذّر تصدير الكشف.";
  return new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
 }
}
