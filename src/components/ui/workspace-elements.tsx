import type { ReactNode } from "react";
import { orderStatusLabel, statusTone } from "@/lib/presentation";

export function PageHeader({ title, description, eyebrow, actions }: { title: string; description?: string; eyebrow?: string; actions?: ReactNode }) {
 return <header className="section-header"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="workspace-header-actions">{actions}</div>}</header>;
}
export function EmptyState({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
 return <section className="empty-state"><h2>{title}</h2>{description && <p className="text-muted">{description}</p>}{actions}</section>;
}
export function OrderStatusBadge({ status }: { status: string }) {
 return <span className={`badge ${statusTone(status)}`}>{orderStatusLabel(status)}</span>;
}
