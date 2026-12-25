"use client";
import { useCallback, useRef, useState } from "react";
import { Check, ChevronDown, Filter } from "lucide-react";
import { useClickOutside } from "@/hooks/useClickOutside";
import { cn } from "@/utils/cn";

export interface FilterOption { value: string; label: string }

/** Compact single-select filter button. Empty string means "all". */
export function FilterDropdown({ label, value, options, onChange, allLabel = "All" }: { label: string; value: string; options: (string | FilterOption)[]; onChange: (v: string) => void; allLabel?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);
  const opts: FilterOption[] = [{ value: "", label: allLabel }, ...options.map((o) => (typeof o === "string" ? { value: o, label: o } : o))];
  const current = opts.find((o) => o.value === value);
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-sm border px-3 text-[12px] transition-colors",
          value ? "border-primary/40 bg-primary-soft text-primary" : "border-border-strong/80 bg-surface text-fg-muted hover:text-fg",
        )}
      >
        <Filter className="h-3.5 w-3.5" />
        <span className="whitespace-nowrap">
          {label}
          {value && <span className="font-medium">: {current?.label}</span>}
        </span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute left-0 z-40 mt-1.5 max-h-72 min-w-[12rem] animate-scale-in overflow-y-auto rounded-sm border border-border bg-surface p-1 shadow-pop scrollbar-thin">
          {opts.map((o) => (
            <button
              key={o.value}
              onClick={() => {
                onChange(o.value);
                close();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 text-left text-[12px] text-fg hover:bg-surface-sunken"
            >
              {o.label}
              {o.value === value && <Check className="h-3.5 w-3.5 text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
