"use client";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarRange } from "lucide-react";
import { Kbd } from "@/components/shortcuts/Kbd";
import { useShortcut } from "@/context/ShortcutContext";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { addDays, financialYear, todayISO } from "@/utils/date";
import { formatDate, formatDateTime } from "@/utils/format";
import { cn } from "@/utils/cn";
import { PageHeader, type Crumb } from "@/components/common/PageHeader";
import { ReportActions } from "./ReportToolbar";

export interface Period { from: string; to: string }

/** Financial years from the books-beginning date up to the current year. */
export function useFinancialYears() {
  const start = useSettingsStore((s) => s.general.financialYearStart);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  return useMemo(() => {
    const out: { label: string; from: string; to: string }[] = [];
    let fy = financialYear(begin, start);
    const last = financialYear(todayISO(), start);
    for (let i = 0; i < 30; i++) {
      out.push(fy);
      if (fy.from >= last.from) break;
      fy = financialYear(addDays(fy.to, 1), start);
    }
    return out.reverse();
  }, [begin, start]);
}

function defaultPeriod(kind: string, fyStart: "April" | "January", booksBegin: string): Period {
  const t = todayISO();
  const fy = financialYear(t, fyStart);
  if (kind === "month") return { from: `${t.slice(0, 7)}-01`, to: t };
  if (kind === "last30") return { from: addDays(t, -29), to: t };
  if (kind === "quarter") {
    const d = new Date(`${t}T00:00:00`);
    const qStartMonth = Math.floor(d.getMonth() / 3) * 3;
    return { from: `${d.getFullYear()}-${String(qStartMonth + 1).padStart(2, "0")}-01`, to: t };
  }
  return { from: fy.from < booksBegin ? booksBegin : fy.from, to: fy.to > t ? t : fy.to };
}

/** Report period state seeded from Settings → Report Preferences. */
export function usePeriod(initial?: Period) {
  const prefs = useSettingsStore((s) => s.reports.defaultPeriod);
  const fyStart = useSettingsStore((s) => s.general.financialYearStart);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  const [period, setPeriod] = useState<Period>(() => initial ?? defaultPeriod(prefs, fyStart, begin));
  return [period, setPeriod] as const;
}

/** FY selector + from/to dates. `asOn` renders a single "as on" date (Balance Sheet). */
export function PeriodPicker({ value, onChange, asOn = false }: { value: Period; onChange: (p: Period) => void; asOn?: boolean }) {
  const fys = useFinancialYears();
  const fromRef = useRef<HTMLInputElement>(null);
  useShortcut("report.period", () => fromRef.current?.focus());
  const t = todayISO();
  const currentFy = fys.find((f) => (asOn ? value.to >= f.from && value.to <= f.to : value.from >= f.from && value.to <= f.to && (value.from === f.from || value.to === (f.to > t ? t : f.to))));
  const choose = (label: string) => {
    const fy = fys.find((f) => f.label === label);
    if (!fy) return;
    const to = fy.to > t ? t : fy.to;
    onChange({ from: fy.from, to });
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <CalendarRange className="h-4 w-4 text-fg-subtle" />
      <select className="field-base h-8 w-auto pr-6" value={currentFy?.label ?? ""} onChange={(e) => choose(e.target.value)} aria-label="Financial year">
        <option value="">Custom period</option>
        {fys.map((f) => <option key={f.label} value={f.label}>FY {f.label}</option>)}
      </select>
      {asOn ? (
        <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">
          As on
          <input ref={fromRef} type="date" className="field-base h-8 w-[9.5rem]" value={value.to} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
        </label>
      ) : (
        <>
          <input ref={fromRef} type="date" className="field-base h-8 w-[9.5rem]" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} aria-label="From date" />
          <span className="text-fg-subtle">to</span>
          <input type="date" className="field-base h-8 w-[9.5rem]" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} aria-label="To date" />
        </>
      )}
      <Kbd id="report.period" />
    </div>
  );
}

/** Company letterhead + statement title for printed reports (hidden on screen). */
export function StatementHeader({ title, period, subtitle }: { title: string; period: string; subtitle?: string }) {
  const g = useSettingsStore((s) => s.general);
  return (
    <div className="print-only mb-3 border-b-2 border-black pb-2 text-center text-black">
      <p className="text-[13px] font-bold uppercase tracking-wide">{g.companyName}</p>
      <p className="text-[10px]">{[g.address, g.city, g.state, g.pin].filter(Boolean).join(", ")}{g.gstin ? ` · GSTIN ${g.gstin}` : ""}</p>
      <p className="mt-1.5 text-[12px] font-bold">{title}</p>
      {subtitle && <p className="text-[11px]">{subtitle}</p>}
      <p className="text-[10.5px]">{period}</p>
    </div>
  );
}

export function StatementFooter() {
  const sig = useSettingsStore((s) => s.reports.showSignatures);
  const company = useSettingsStore((s) => s.general.companyName);
  const pageNumbers = useSettingsStore((s) => s.reports.showPageNumbers);
  return (
    <div className="print-only mt-6 text-[10px] text-black">
      {/* Settings → Report Preferences: page numbers are printed by the @page rule unless turned off here. */}
      {!pageNumbers && <style>{"@page { @bottom-right { content: none; } }"}</style>}
      {sig && (
        <div className="mb-4 mt-10 flex justify-between">
          <span className="w-40 border-t border-black pt-1 text-center">Prepared by</span>
          <span className="w-40 border-t border-black pt-1 text-center">Checked by</span>
          <span className="w-48 border-t border-black pt-1 text-center">For {company}<br />Authorised Signatory</span>
        </div>
      )}
      <p className="text-center">Printed on {formatDateTime(new Date().toISOString())} · BillBook</p>
    </div>
  );
}

export const periodText = (p: Period, asOn = false) => (asOn ? `As on ${formatDate(p.to)}` : `For the period ${formatDate(p.from)} to ${formatDate(p.to)}`);

/**
 * Standard report page: header with actions, filter bar and a printable statement body.
 */
export function ReportPage({
  title, description, breadcrumbs, filters, onExcel, period, asOn, subtitle, children, aside, toolbarRight,
}: {
  title: string;
  description?: string;
  breadcrumbs?: Crumb[];
  filters?: ReactNode;
  toolbarRight?: ReactNode;
  onExcel?: () => void;
  period: Period;
  asOn?: boolean;
  subtitle?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} description={description} breadcrumbs={breadcrumbs ?? [{ label: "Reports", href: "/reports" }, { label: title }]} actions={onExcel && <ReportActions onExcel={onExcel} />} />
      {aside}
      <div className="card statement">
        {(filters || toolbarRight) && (
          <div className="no-print flex flex-col gap-2 border-b border-border px-3 py-2 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">{filters}</div>
            {toolbarRight && <div className="flex flex-wrap items-center gap-2">{toolbarRight}</div>}
          </div>
        )}
        <div className="print:p-0">
          <StatementHeader title={title} period={periodText(period, asOn)} subtitle={subtitle} />
          {children}
          <StatementFooter />
        </div>
      </div>
    </>
  );
}

/** Two-state toggle (e.g. Summary / Detailed). */
export function ViewToggle<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex rounded border border-border p-px text-xs">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn("whitespace-nowrap rounded-sm px-2 py-1", value === o.value ? "bg-primary text-primary-fg" : "text-fg-muted hover:text-fg")}>{o.label}</button>
      ))}
    </div>
  );
}
