import Link from "next/link";
import type { ReactNode } from "react";

export interface Crumb { label: string; href?: string }

/**
 * Cream title strip at the top of every window (e.g. "Sales Bill [ Printed ] - ADMIN"):
 * breadcrumbs on the left, the title centred, the window's actions on the right.
 */
export function PageHeader({ title, description, actions, breadcrumbs }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; breadcrumbs?: Crumb[] }) {
  return (
    <div className="no-print cream-strip -mx-2 -mt-2 mb-2 border-b border-border-strong/60 px-2 py-1 sm:-mx-3 sm:-mt-3 sm:px-3">
      <div className="grid items-center gap-x-3 gap-y-1 md:grid-cols-[1fr_auto_1fr]">
        <div className="min-w-0 text-[11px] text-fg-muted">
          {breadcrumbs && (
            <nav className="flex flex-wrap items-center gap-1" aria-label="Breadcrumb">
              {breadcrumbs.map((c, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <span className="text-fg-subtle">»</span>}
                  {c.href ? <Link href={c.href} className="text-th hover:underline">{c.label}</Link> : <span>{c.label}</span>}
                </span>
              ))}
            </nav>
          )}
        </div>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-[17px] font-normal leading-tight tracking-tight text-fg">{title}</h1>
          {description && <p className="truncate text-[11px] text-fg-muted">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-start gap-1 md:justify-end">{actions}</div>
      </div>
    </div>
  );
}
