"use client";

export function ReportActions() {
  return <div className="report-actions no-print">
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>طباعة التقرير / حفظ PDF</button>
  </div>;
}
