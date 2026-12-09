import { HttpError } from "@/lib/authorize";
import { loadAgentShopTotals } from "@/lib/field-shop-summary";
import { fieldShopSummaryCsv } from "@/lib/field-shop-summary-csv";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
 try {
  const agents = await loadAgentShopTotals();
  return new Response(fieldShopSummaryCsv(agents), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="field-shop-summary.csv"' } });
 } catch (error) {
  const denied = error instanceof HttpError && (error.status === 401 || error.status === 403);
  return new Response(denied ? "سجّل الدخول بحساب أدمن لتصدير الملخص." : "تعذّر تصدير الملخص. حاول مرة ثانية.", {
   status: denied ? error.status : 500,
   headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
  });
 }
}
