import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface SummaryItem {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  href?: string;
  tone?: "default" | "positive" | "negative" | "warning";
}

const TONE = { default: "text-fg", positive: "text-[rgb(var(--dr))]", negative: "text-[rgb(var(--cr))]", warning: "text-amber-700 dark:text-amber-400" };

/** Compact row of key figures in one bordered strip (ERP style – no oversized cards). */
export function SummaryStrip({ items, className }: { items: SummaryItem[]; className?: string }) {
  return (
    <div className={cn("card grid divide-y divide-border sm:divide-y-0 sm:divide-x", className)} style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}>
      {items.map((it) => {
        const body = (
          <>
            <p className="truncate border-b border-border bg-cream px-2 py-[2px] text-[11px] font-bold text-fg">{it.label}</p>
            <p className={cn("truncate px-2 pt-0.5 text-right text-[13px] font-bold tabular-nums", TONE[it.tone ?? "default"])}>{it.value}</p>
            {it.hint ? <p className="truncate px-2 pb-0.5 text-right text-[11px] text-fg-muted">{it.hint}</p> : <div className="pb-0.5" />}
          </>
        );
        return it.href ? (
          <Link key={it.label} href={it.href} className="block hover:bg-primary-soft">{body}</Link>
        ) : (
          <div key={it.label}>{body}</div>
        );
      })}
    </div>
  );
}
