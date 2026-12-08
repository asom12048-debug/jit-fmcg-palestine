"use client";

export function ReportActions({ startDate, endDate, warehouseId, paymentMethod }: { startDate: string; endDate: string; warehouseId?: string; paymentMethod?: string }) {
  const query = new URLSearchParams({ startDate, endDate });
  if (warehouseId) query.set("warehouseId", warehouseId);
  if (paymentMethod) query.set("paymentMethod", paymentMethod);
  return <div className="report-actions no-print"><a className="btn btn-secondary" href={`/api/admin/warehouse/reports/delivery-proofs/export-range?${query.toString()}`}>تصدير الفترة إلى Excel</a><button type="button" className="btn btn-primary" onClick={() => window.print()}>طباعة التقرير / حفظ PDF</button></div>;
}
