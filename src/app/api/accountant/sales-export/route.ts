import { HttpError } from "@/lib/authorize";
import { FINANCE_EXPORT_LIMIT, financialSales, financePaymentLabel } from "@/lib/accounting-report";
import { csvCell } from "@/lib/field-shop-csv";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
export async function GET(request: Request) {
 try {
  const report = await financialSales(new URL(request.url).searchParams.get("days"), undefined, "export");
  if (report.hasNext) return fail(`التقرير يتجاوز ${FINANCE_EXPORT_LIMIT} طلب. اختَر فترة أقصر.`, 422);
  const rows = [["رقم الطلب", "المحل", "وقت التسليم (UTC)", "الحالة", "المبلغ النهائي (شيكل)"], ...report.rows.map(row => [row.id, row.shop, row.deliveredAt.toISOString(), financePaymentLabel(row.payment), row.amount])];
  return new Response("\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n", { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="delivered-orders.csv"' } });
 } catch (error) {
  if (error instanceof HttpError && (error.status === 401 || error.status === 403)) return fail("تصدير التقرير يتطلب صلاحية الحسابات.", error.status);
  return fail("تعذّر تصدير التقرير.", 500);
 }
}
