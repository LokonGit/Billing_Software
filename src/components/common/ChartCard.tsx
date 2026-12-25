import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface LegendEntry { label: string; color: string }

/** Frame for a chart: title, optional legend and actions, fixed-height plot area. */
export function ChartCard({ title, description, legend, actions, children, height = 260, className }: { title: string; description?: string; legend?: LegendEntry[]; actions?: ReactNode; children: ReactNode; height?: number; className?: string }) {
  return (
    <div className={cn("card flex flex-col", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-2 py-[3px]">
        <div className="min-w-0">
          <h3 className="text-[12px] font-bold text-th">{title}</h3>
          {description && <p className="text-[11px] text-fg-muted">{description}</p>}
        </div>
        <div className="flex items-center gap-3">
          {legend && (
            <div className="flex flex-wrap items-center gap-3">
              {legend.map((l) => (
                <span key={l.label} className="inline-flex items-center gap-1.5 text-[11px] text-fg">
                  <span className="h-2.5 w-4" style={{ background: l.color }} />
                  {l.label}
                </span>
              ))}
            </div>
          )}
          {actions}
        </div>
      </div>
      <div className="bg-surface px-1 pb-2 pt-2" style={{ height }}>
        {children}
      </div>
    </div>
  );
}

interface TooltipEntry { name?: string | number; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }

/** Shared Recharts tooltip: label + one row per series, values formatted by the caller. */
export function ChartTooltip({ active, payload, label, format }: { active?: boolean; payload?: TooltipEntry[]; label?: string | number; format?: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[10rem] border border-fg/60 bg-[#ffffe1] px-2 py-1 text-[11px] text-black shadow-pop dark:bg-[#2c2a1a] dark:text-[#f2ecc8]">
      {label !== undefined && <p className="mb-1 font-bold">{label}</p>}
      {payload.map((p) => (
        <div key={String(p.dataKey ?? p.name)} className="flex items-center justify-between gap-4 py-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-bold tabular-nums">{format ? format(Number(p.value)) : p.value}</span>
        </div>
      ))}
    </div>
  );
}
