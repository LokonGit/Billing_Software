"use client";
import { cn } from "@/utils/cn";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Segmented tab control used for filters and section switching. */
export function Tabs<T extends string>({ items, value, onChange, className, size = "md" }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; className?: string; size?: "sm" | "md" }) {
  return (
    <div role="tablist" className={cn("inline-flex max-w-full items-end gap-px overflow-x-auto", className)}>
      {items.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-t border border-border-strong/70 font-bold",
            size === "sm" ? "px-2 py-[2px] text-[11px]" : "px-2.5 py-[3px] text-[12px]",
            value === t.value ? "relative -mb-px border-b-surface bg-surface text-fg" : "bar-menu text-th hover:brightness-105",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn("px-1 text-[10.5px] tabular-nums", value === t.value ? "bg-primary-soft text-th" : "text-fg-subtle")}>({t.count})</span>
          )}
        </button>
      ))}
    </div>
  );
}
