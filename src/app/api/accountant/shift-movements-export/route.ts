import { HttpError } from "@/lib/authorize";
import { loadShiftMovements, movementLabel } from "@/lib/accounting-workspace";
import { csvCell } from "@/lib/field-shop-csv";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const fail = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
export async function GET(request: Request) {
 try {
  const { shift, rows, hasNext } = await loadShiftMovements(new URL(request.url).searchParams.get("shift"), undefined, "export");
  if (hasNext) return fail("الوردية فيها أكثر من ٥٬٠٠٠ حركة. لم يُصدّر ملف ناقص.", 422);
  const csv = [["مرجع الوردية", "مرجع الحركة", "وقت التسجيل (UTC)", "النوع", "المبلغ (شيكل)"], ...rows.map(row => [shift.id, row.id, row.createdAt.toISOString(), movementLabel(row.type), row.amount])];
  return new Response("\uFEFF" + csv.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n", { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="shift-cash-movements.csv"' } });
 } catch (error) {
  if (error instanceof HttpError) return fail(error.status === 404 ? "الوردية غير موجودة." : error.status === 400 ? "مرجع الوردية غير صالح." : "يلزم حساب مخوّل للتصدير.", error.status);
  return fail("تعذّر تصدير حركات الوردية.", 500);
 }
}
