import { csvCell } from "./field-shop-csv";
import type { loadAgentShopTotals } from "./field-shop-summary";

type SummaryRow = Awaited<ReturnType<typeof loadAgentShopTotals>>[number];

export function fieldShopSummaryCsv(agents: readonly SummaryRow[]) {
 const header = ["المندوب", "إجمالي المحلات", "مفعّلة", "بانتظار التفعيل", "صلاحية المندوب", "إجمالي المبيعات (شيكل)"];
 const rows = agents.map(agent => [agent.name, agent.total.toString(), agent.activated.toString(), agent.pending.toString(), agent.enabled ? "مفعّلة" : "موقوفة", agent.totalSales]);
 return "\uFEFF" + [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
