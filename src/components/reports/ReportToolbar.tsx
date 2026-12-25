"use client";
import type { ReactNode } from "react";
import { FileDown, FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/shortcuts/Kbd";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { printPage } from "@/utils/export";

/**
 * Export & print actions shared by every report. Printing uses the dedicated statement layout
 * (company header, period, page numbers) – the application chrome is never printed.
 * PDF uses the browser's "Save as PDF" print target.
 */
export function ReportActions({ onExcel }: { onExcel: () => void }) {
  const toast = useToast();
  const excel = () => { onExcel(); toast.success("Excel export ready", "Downloaded as CSV (opens in Excel)."); };
  const pdf = () => { toast.info("Choose “Save as PDF” as the destination in the print dialog"); printPage(); };
  useShortcut("report.export", excel);
  useShortcut("report.print", () => printPage());
  useShortcut("report.pdf", pdf);
  return (
    <div className="no-print flex flex-wrap gap-1.5">
      <Button variant="secondary" size="sm" onClick={excel} title="Export to Excel"><FileSpreadsheet /> Excel <Kbd id="report.export" /></Button>
      <Button variant="secondary" size="sm" onClick={pdf} title="Save as PDF"><FileDown /> PDF <Kbd id="report.pdf" /></Button>
      <Button variant="secondary" size="sm" onClick={() => printPage()} title="Print"><Printer /> Print <Kbd id="report.print" /></Button>
    </div>
  );
}

/** Filter row container for reports. */
export function ReportFilters({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="no-print flex flex-col gap-2 border-b border-border px-3 py-2 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

/** Small header printed above report tables (visible on paper only). */
export function PrintHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="hidden border-b border-border px-4 py-2 print:block">
      <p className="text-base font-bold">{title}</p>
      {subtitle && <p className="text-[11px] text-fg-muted">{subtitle}</p>}
    </div>
  );
}
