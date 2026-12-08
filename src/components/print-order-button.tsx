"use client";
export function PrintOrderButton() {
  return <button className="btn btn-primary invoice-controls" type="button" onClick={() => window.print()}>طباعة بيان الطلب</button>;
}
