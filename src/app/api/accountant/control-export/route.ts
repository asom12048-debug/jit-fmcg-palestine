import { HttpError } from "@/lib/authorize";
import { accountingControlRows, loadAccountingControl } from "@/lib/accounting-control";
import { csvCell } from "@/lib/field-shop-csv";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
export async function GET(request: Request) {
 try {
  const query = new URL(request.url).searchParams;
  const report = await loadAccountingControl({ view: query.get("view") ?? undefined, days: query.get("days") ?? undefined, q: query.get("q") ?? undefined, method: query.get("method") ?? undefined }, "export");
  if (report.hasNext) return fail("النتائج أكثر من ٥٬٠٠٠ صف. ضيّق البحث أو اختَر فترة أقصر لسجل الدفعات.", 422);
  const body = "\uFEFF" + accountingControlRows(report).map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="accounting-${report.view}.csv"` } });
 } catch (error) {
  if (error instanceof HttpError && (error.status === 401 || error.status === 403)) return fail("يلزم حساب مخوّل للتصدير.", error.status);
  return fail("تعذّر تصدير التقرير.", 500);
 }
}
