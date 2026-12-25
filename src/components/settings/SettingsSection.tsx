import type { ReactNode } from "react";

/** Settings group: navy caption bar, description and controls, optional button row. */
export function SettingsSection({ title, description, children, footer }: { title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="card">
      <div className="panel-head"><h3 className="text-[12px] font-bold text-th">{title}</h3></div>
      {description && <p className="border-b border-border bg-cream-strip px-2 py-1 text-[11px] text-fg-muted">{description}</p>}
      <div className="min-w-0 p-3">{children}</div>
      {footer && <div className="flex justify-end gap-1.5 border-t border-border bg-surface-muted px-3 py-1.5">{footer}</div>}
    </section>
  );
}
