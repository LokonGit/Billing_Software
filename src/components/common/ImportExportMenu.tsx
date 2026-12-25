"use client";
import { useRef } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/context/ToastContext";
import { parseCsv } from "@/utils/export";

/** Import (CSV) and Export (Excel-compatible CSV) buttons for master listings. */
export function ImportExportMenu({ onExport, onImport, templateHint }: { onExport: () => void; onImport?: (rows: Record<string, string>[]) => number; templateHint?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  return (
    <>
      {onImport && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const rows = parseCsv(await file.text());
              if (!rows.length) {
                toast.error("Nothing to import", templateHint ?? "The file has no data rows.");
                return;
              }
              const count = onImport(rows);
              if (count) toast.success(`${count} records imported`, file.name);
              else toast.error("No valid rows found", templateHint);
            }}
          />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} title={templateHint}>
            <Upload /> Import
          </Button>
        </>
      )}
      <Button
        variant="secondary"
        onClick={() => {
          onExport();
          toast.success("Export ready", "Downloaded as CSV – opens in Excel.");
        }}
      >
        <FileSpreadsheet className="sm:hidden" />
        <Download className="hidden sm:block" /> Export
      </Button>
    </>
  );
}
