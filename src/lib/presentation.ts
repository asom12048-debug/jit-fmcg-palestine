export const orderStatusLabels: Record<string, string> = {
  PENDING_PROCUREMENT: "قيد التجهيز",
  LOADED_ON_VEHICLE: "خرج للتسليم",
  DELIVERED_PAID: "تم التسليم والدفع",
  POSTPONED_CLOSED: "مؤجل أو مغلق",
};
export const shiftStatusLabels: Record<string, string> = { OPEN: "وردية مفتوحة", ZEROED_OUT: "تمت التسوية" };
export function orderStatusLabel(status: string){ return orderStatusLabels[status] ?? status; }
export function shiftStatusLabel(status: string){ return shiftStatusLabels[status] ?? status; }
export function statusTone(status: string){
  if (status === "DELIVERED_PAID" || status === "ZEROED_OUT") return "badge-success";
  if (status === "POSTPONED_CLOSED") return "badge-danger";
  if (status === "LOADED_ON_VEHICLE" || status === "OPEN") return "badge-info";
  return "badge-warning";
}
export function formatDate(value: Date | string){ return new Intl.DateTimeFormat("ar-PS", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }
