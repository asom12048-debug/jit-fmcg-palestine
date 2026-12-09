import { HttpError } from "@/lib/authorize";
import { accountingAuditCsv, loadAccountingAudit } from "@/lib/accounting-audit";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
export async function GET(request: Request) {
 try {
  const query = new URL(request.url).searchParams;
  const param = (key: string) => { const values = query.getAll(key); return values.length > 1 ? values : values[0]; };
  const report = await loadAccountingAudit({ action: param("action"), q: param("q"), from: param("from"), to: param("to") }, "export");
  if (report.invalidRange) return fail("تحقّق من التواريخ: تاريخ البداية لازم يكون قبل تاريخ النهاية أو نفسه.", 400);
  if (report.hasNext) return fail("أكثر من ٥٬٠٠٠ حركة مطابقة. ضيّق الفترة أو الفلاتر؛ ما تم تنزيل ملف ناقص.", 422);
  return new Response(accountingAuditCsv(report.rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="accounting-audit.csv"' } });
 } catch (error) {
  if (error instanceof HttpError && (error.status === 401 || error.status === 403)) return fail("تصدير السجل يتطلب صلاحية الحسابات.", error.status);
  return fail("تعذّر تصدير سجل التدقيق.", 500);
 }
}
