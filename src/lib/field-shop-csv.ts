import type { ShopReportRow } from "./field-shop-dashboard";

export function csvCell(value: string | number | null) {
 const text = String(value ?? "").replace(/[\r\n\t]+/g, " ");
 // Prefix formula-like text with a visible character, not a spreadsheet escape.
 const safe = typeof value !== "number" && /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(text) ? `· ${text}` : text;
 return `"${safe.replace(/"/g, '""')}"`;
}
export function fieldShopCsv(rows: readonly ShopReportRow[], admin: boolean) {
 const header = ["اسم المحل", ...(admin ? ["المندوب"] : []), "المدينة", "الحي", "وصف الموقع", "خط العرض", "خط الطول", "حالة التفعيل", "تاريخ التسجيل (UTC)", "تاريخ التفعيل (UTC)"];
 const lines = rows.map(shop => [shop.shopName, ...(admin ? [shop.agentName] : []), shop.city, shop.zone, shop.address, shop.latitude, shop.longitude, shop.activatedAt ? "مفعّل" : "بانتظار التفعيل", shop.createdAt.toISOString(), shop.activatedAt?.toISOString() ?? ""]);
 return "\uFEFF" + [header, ...lines].map(line => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
