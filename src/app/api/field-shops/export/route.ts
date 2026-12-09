import { HttpError } from "@/lib/authorize";
import { fieldShopCsv } from "@/lib/field-shop-csv";
import { loadFieldShopDashboard, SHOP_EXPORT_LIMIT } from "@/lib/field-shop-dashboard";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const error = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
 const query = new URL(request.url).searchParams;
 const audience = query.get("audience");
 if (audience !== "admin" && audience !== "agent") return error("نوع التقرير غير صالح.", 400);
 try {
  const report = await loadFieldShopDashboard(audience, { agent: query.get("agent") ?? undefined, q: query.get("q") ?? undefined, status: query.get("status") ?? undefined }, "export");
  if (!report) return error("ما عندك صلاحية لتصدير التقرير.", 403);
  if (report.hasNext) return error(`أكثر من ${SHOP_EXPORT_LIMIT} محل مطابق. حدّد مندوبًا أو ضيّق البحث ثم أعد التصدير.`, 422);
  return new Response(fieldShopCsv(report.shops, audience === "admin"), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="field-shops.csv"' } });
 } catch (cause) {
  if (cause instanceof HttpError && (cause.status === 401 || cause.status === 403)) return error("سجّل الدخول بحساب مخوّل لتصدير التقرير.", cause.status);
  return error("تعذّر تصدير التقرير. حاول مرة ثانية.", 500);
 }
}
