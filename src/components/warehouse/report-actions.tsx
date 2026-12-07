"use client";
export function ReportActions({date}:{date:string}){return <div className="report-actions no-print"><a className="btn btn-secondary" href={`/api/admin/warehouse/reports/delivery-proofs/export?date=${encodeURIComponent(date)}`}>تصدير إلى Excel</a><button type="button" className="btn btn-primary" onClick={()=>window.print()}>طباعة التقرير / حفظ PDF</button></div>}
