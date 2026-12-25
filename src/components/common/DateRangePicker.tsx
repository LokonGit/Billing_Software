"use client";
import { useCallback, useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useClickOutside } from "@/hooks/useClickOutside";
import { addDays, financialYear, todayISO } from "@/utils/date";
import { formatDate } from "@/utils/format";
import { cn } from "@/utils/cn";

export interface DateRange { from: string; to: string }

function presets(): { label: string; range: DateRange }[] {
  const t = todayISO();
  const monthStart = `${t.slice(0, 7)}-01`;
  const d = new Date();
  const lastMonthStart = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const lastMonthEnd = new Date(d.getFullYear(), d.getMonth(), 0);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const fy = financialYear(t);
  return [
    { label: "Today", range: { from: t, to: t } },
    { label: "Last 7 days", range: { from: addDays(t, -6), to: t } },
    { label: "This month", range: { from: monthStart, to: t } },
    { label: "Last month", range: { from: iso(lastMonthStart), to: iso(lastMonthEnd) } },
    { label: "Last 90 days", range: { from: addDays(t, -89), to: t } },
    { label: "This financial year", range: { from: fy.from, to: t } },
    { label: "Last 12 months", range: { from: addDays(t, -364), to: t } },
  ];
}

/** Date range selector with presets. Empty range means "all time". */
export function DateRangePicker({ value, onChange, className }: { value: DateRange; onChange: (r: DateRange) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange>(value);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);
  const active = Boolean(value.from || value.to);
  const label = active ? `${value.from ? formatDate(value.from) : "Start"} – ${value.to ? formatDate(value.to) : "Today"}` : "All dates";

  return (
    <div className={cn("relative", className)} ref={ref}>
      <button
        onClick={() => {
          setDraft(value);
          setOpen((o) => !o);
        }}
        className={cn(
          "inline-flex h-8 items-center gap-2 rounded border px-2.5 text-[12px] transition-colors",
          active ? "border-primary/40 bg-primary-soft text-primary" : "border-border-strong bg-surface text-fg-muted hover:text-fg",
        )}
      >
        <CalendarDays className="h-3.5 w-3.5" />
        <span className="whitespace-nowrap">{label}</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1.5 flex w-[min(30rem,calc(100vw-2rem))] animate-scale-in flex-col overflow-hidden rounded-sm border border-border bg-surface shadow-pop sm:flex-row md:left-0 md:right-auto">
          <div className="flex flex-wrap gap-1 border-b border-border p-2 sm:w-44 sm:flex-col sm:flex-nowrap sm:border-b-0 sm:border-r">
            {presets().map((p) => (
              <button key={p.label} onClick={() => { onChange(p.range); close(); }} className="rounded-sm px-2.5 py-1.5 text-left text-[12px] text-fg hover:bg-surface-sunken">
                {p.label}
              </button>
            ))}
            <button onClick={() => { onChange({ from: "", to: "" }); close(); }} className="rounded-sm px-2.5 py-1.5 text-left text-[12px] text-fg-muted hover:bg-surface-sunken">
              All dates
            </button>
          </div>
          <div className="flex-1 space-y-3 p-4">
            <p className="text-[12px] font-bold text-th">Custom range</p>
            <div>
              <label className="label">From</label>
              <input type="date" className="field-base" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
            </div>
            <div>
              <label className="label">To</label>
              <input type="date" className="field-base" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={close}>Cancel</Button>
              <Button size="sm" onClick={() => { onChange(draft); close(); }}>Apply</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
