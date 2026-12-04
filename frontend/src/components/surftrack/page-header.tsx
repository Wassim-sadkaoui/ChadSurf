import type { ReactNode } from "react";
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-top">
      <div>
        {eyebrow && <div className="eyebrow mb-3 text-primary">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  );
}
export function StatGrid({ stats }: { stats: { label: string; value: string; detail: string }[] }) {
  return (
    <div className="stat-grid">
      {stats.map((s) => (
        <div key={s.label} className="stat">
          <div className="stat-label">{s.label}</div>
          <div className="stat-value">{s.value}</div>
          <div className="stat-detail">{s.detail}</div>
        </div>
      ))}
    </div>
  );
}
