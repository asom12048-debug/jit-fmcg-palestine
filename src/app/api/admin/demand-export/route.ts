import { HttpError } from "@/lib/authorize";
import { DEMAND_EXPORT_LIMIT, loadProductDemand, loadShopDemand } from "@/lib/admin-shop-demand";
import { csvCell } from "@/lib/field-shop-csv";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const error = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
 const query = new URL(request.url).searchParams;
 const kind = query.get("kind");
 if (kind !== "shop" && kind !== "product") return error("نوع التقرير غير صالح.", 400);
 const filters = { q: query.get("q") ?? undefined, sort: query.get("sort") ?? undefined, agent: query.get("agent") ?? undefined, category: query.get("category") ?? undefined };
 try {
  const report = kind === "shop" ? await loadShopDemand(filters, "export") : await loadProductDemand(filters, "export");
  if (report.hasNext) return error(`أكثر من ${DEMAND_EXPORT_LIMIT} نتيجة مطابقة. ضيّق البحث أو الفلاتر ثم أعد التصدير.`, 422);
  const columns = kind === "shop" ? ["المحل", "المندوب", "عدد الطلبات", "إجمالي المبيعات (شيكل)"] : ["الصنف", "الرمز", "الفئة", "حجم الوحدة", "الوحدات المطلوبة", "عدد الطلبات"];
  const rows = report.rows.map(row => "sku" in row ? [row.name, row.sku, row.category, row.unitSize, row.units.toString(), row.orders.toString()] : [row.name, row.category, row.orders.toString(), row.totalSales]);
  const body = "\uFEFF" + [columns, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-demand.csv"` } });
 } catch (cause) {
  if (cause instanceof HttpError && (cause.status === 401 || cause.status === 403)) return error("سجّل الدخول بحساب أدمن لتصدير التقرير.", cause.status);
  return error("تعذّر تصدير التقرير. حاول مرة ثانية.", 500);
 }
}
