import type { HTMLAttributes, ReactNode, TableHTMLAttributes } from "react";

export function FormSurface({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`form-surface ${className}`.trim()} {...props}>{children}</div>;
}

export function FormGrid({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`form-grid ${className}`.trim()} {...props}>{children}</div>;
}

export function DataTableShell({ children, label, toolbar }: { children: ReactNode; label: string; toolbar?: ReactNode }) {
  return <section aria-label={label}>{toolbar && <div className="table-toolbar">{toolbar}</div>}<div className="data-table-shell" tabIndex={0} role="region" aria-label={`${label}، مرّر أفقياً عند الحاجة`}>{children}</div></section>;
}

export function DataTable({ children, className = "", ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={`data-table ${className}`.trim()} {...props}>{children}</table>;
}
