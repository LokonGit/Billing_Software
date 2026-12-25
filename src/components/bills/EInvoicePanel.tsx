"use client";
import Link from "next/link";
import { useState } from "react";
import { QrCode, Zap } from "lucide-react";
import type { Bill, EInvoiceInfo } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FieldWrapper } from "@/components/common/FormField";
import { useToast } from "@/context/ToastContext";
import { EINVOICE_SERVICE_AVAILABLE, EINVOICE_SERVICE_NAME, EInvoiceServiceUnavailable, generateEInvoice } from "@/lib/einvoice";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

export const EMPTY_EINVOICE: EInvoiceInfo = { irn: "", ackNo: "", ackDate: "", ewayBillNo: "", ewayBillDate: "" };

/** Turns the editor's e-invoice fields into what is stored on the bill (nothing when there is no IRN). */
export function cleanEInvoice(e: EInvoiceInfo): EInvoiceInfo | undefined {
  const irn = e.irn.trim();
  if (!irn) return undefined;
  return {
    irn, ackNo: e.ackNo.trim(), ackDate: e.ackDate.trim(), ewayBillNo: e.ewayBillNo?.trim() || undefined, ewayBillDate: e.ewayBillDate?.trim() || undefined,
    ...(e.signedQr ? { signedQr: e.signedQr } : {}), status: e.status === "Cancelled" ? "Cancelled" : "Generated",
  };
}

/**
 * E-invoice (IRN) block of a sales invoice / credit note. IRN generation will be provided through the
 * BillBook e-Invoice service; until then the IRN, Ack and e-Way Bill details can be typed in.
 */
export function EInvoicePanel({ value, onChange, buildBill, readOnly }: { value: EInvoiceInfo; onChange: (v: EInvoiceInfo) => void; buildBill: () => Bill; readOnly?: boolean }) {
  const toast = useToast();
  const settings = useSettingsStore((s) => s.einvoice);
  const seller = useSettingsStore((s) => s.general);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof EInvoiceInfo, v: string) => onChange({ ...value, [k]: v });
  const generated = Boolean(value.irn.trim());

  const generate = async () => {
    setBusy(true);
    try {
      const info = await generateEInvoice({ bill: buildBill(), seller, settings });
      onChange({ ...value, ...info });
      toast.success("IRN generated", "Save the bill to keep it.");
    } catch (e) {
      if (e instanceof EInvoiceServiceUnavailable) toast.info("E-invoice service coming soon", e.message);
      else toast.error("IRN not generated", String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" data-testid="einvoice-panel">
      <div className="panel-head justify-between">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="text-[12px] font-bold text-th">E-Invoice (IRN)</h3>
          <span className="hidden truncate text-[11px] font-normal opacity-80 md:block">{generated ? "IRN recorded – printed on the bill with the QR code" : "Not generated yet"}</span>
        </div>
        <Link href="/settings/einvoice" className="text-[11px] font-bold hover:underline">Settings</Link>
      </div>
      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={generate} loading={busy} disabled={readOnly || generated} title={EINVOICE_SERVICE_AVAILABLE ? "Generate the IRN" : `${EINVOICE_SERVICE_NAME} – coming soon`}>
            <Zap /> Generate IRN
          </Button>
          {!EINVOICE_SERVICE_AVAILABLE && <span className="rounded-sm border border-border-strong/60 bg-cream px-1.5 py-0.5 text-[10.5px] font-bold text-fg-muted">{EINVOICE_SERVICE_NAME} – coming soon</span>}
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-fg-muted"><QrCode className="h-3.5 w-3.5" /> The printed QR opens the e-invoice copy</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <FieldWrapper label="IRN (Invoice Reference No.)" className="sm:col-span-2 lg:col-span-4" htmlFor="einv-irn">
            <Input id="einv-irn" value={value.irn} disabled={readOnly} onChange={(e) => set("irn", e.target.value.replace(/\s/g, ""))} placeholder="64-character IRN from the e-invoice portal" className="font-mono" maxLength={64} />
          </FieldWrapper>
          <FieldWrapper label="Ack No." htmlFor="einv-ack"><Input id="einv-ack" value={value.ackNo} disabled={readOnly} onChange={(e) => set("ackNo", e.target.value)} /></FieldWrapper>
          <FieldWrapper label="Ack Date" htmlFor="einv-ackdt"><Input id="einv-ackdt" type="date" value={value.ackDate.slice(0, 10)} disabled={readOnly} onChange={(e) => set("ackDate", e.target.value)} /></FieldWrapper>
          <FieldWrapper label="e-Way Bill No." htmlFor="einv-ewb"><Input id="einv-ewb" value={value.ewayBillNo ?? ""} disabled={readOnly} onChange={(e) => set("ewayBillNo", e.target.value)} /></FieldWrapper>
          <FieldWrapper label="e-Way Bill Date" htmlFor="einv-ewbdt"><Input id="einv-ewbdt" type="date" value={(value.ewayBillDate ?? "").slice(0, 10)} disabled={readOnly} onChange={(e) => set("ewayBillDate", e.target.value)} /></FieldWrapper>
        </div>
        {generated && !readOnly && (
          <button type="button" className="link-red text-[11px]" onClick={() => onChange({ ...EMPTY_EINVOICE })}>Clear e-invoice details</button>
        )}
      </div>
    </div>
  );
}
