"use client";
import type { BillTotals } from "@/types";
import { Input } from "@/components/ui/Input";
import { formatCurrency, amountInWords } from "@/utils/format";
import { cn } from "@/utils/cn";

/** Live totals panel: subtotal → taxes → charges → round-off → grand total → balance. */
export function BillSummary({ totals, interState, charges, chargesLabel, onChargesChange, onChargesLabelChange, readOnly }: {
  totals: BillTotals;
  interState: boolean;
  charges: number | string;
  chargesLabel: string;
  onChargesChange?: (v: string) => void;
  onChargesLabelChange?: (v: string) => void;
  readOnly?: boolean;
}) {
  const row = "flex items-center justify-between gap-4 py-[3px] text-[12px]";
  return (
    <div className="card">
      <div className="panel-head">Bill Summary</div>
      <p className="cream-strip border-b border-border px-2 py-0.5 text-[11px] text-fg-muted">{interState ? "Inter-state supply – IGST applies" : "Intra-state supply – CGST + SGST apply"}</p>
      <div className="px-2 py-1">
        <div className={row}><span className="font-bold">Subtotal</span><span className="tabular-nums">{formatCurrency(totals.subtotal)}</span></div>
        <div className={row}><span className="font-bold">Total Discount</span><span className="tabular-nums text-green">− {formatCurrency(totals.discount)}</span></div>
        <div className={cn(row, "border-t border-dashed border-border pt-2.5")}><span className="font-medium">Taxable Amount</span><span className="font-medium tabular-nums">{formatCurrency(totals.taxable)}</span></div>
        <div className={row}><span className="font-bold">CGST</span><span className="tabular-nums">{formatCurrency(totals.cgst)}</span></div>
        <div className={row}><span className="font-bold">SGST</span><span className="tabular-nums">{formatCurrency(totals.sgst)}</span></div>
        <div className={row}><span className="font-bold">IGST</span><span className="tabular-nums">{formatCurrency(totals.igst)}</span></div>
        <div className={cn(row, "gap-2")}>
          {readOnly ? (
            <span className="font-bold">{chargesLabel || "Additional Charges"}</span>
          ) : (
            <input value={chargesLabel} onChange={(e) => onChargesLabelChange?.(e.target.value)} className="min-w-0 flex-1 border border-transparent bg-transparent px-1 py-0.5 text-[12px] font-bold hover:border-border focus:border-primary focus:outline-none" aria-label="Charges label" placeholder="Additional Charges" />
          )}
          {readOnly ? (
            <span className="tabular-nums">{formatCurrency(totals.additionalCharges)}</span>
          ) : (
            <Input type="number" min={0} step="any" value={charges} onChange={(e) => onChargesChange?.(e.target.value)} className="h-[24px] w-28 text-right tabular-nums" aria-label="Additional charges" />
          )}
        </div>
        <div className={row}><span className="font-bold">Round Off</span><span className="tabular-nums">{totals.roundOff >= 0 ? "+" : "−"} {formatCurrency(Math.abs(totals.roundOff))}</span></div>
      </div>
      <div className="border-t border-border bg-surface-muted px-2 py-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[13px] font-bold">Grand Total</span>
          <span className="text-[18px] font-bold tabular-nums text-linkred">{formatCurrency(totals.grandTotal)}</span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-fg-subtle">{amountInWords(totals.grandTotal)}</p>
        <div className="mt-1.5 space-y-1 border-t border-border pt-1.5 text-[12px]">
          <div className="flex justify-between"><span className="font-bold">Paid Amount</span><span className="tabular-nums text-green">{formatCurrency(totals.paid)}</span></div>
          <div className="flex justify-between font-bold">
            <span>Balance Due</span>
            <span className={cn("tabular-nums", totals.balance > 0.009 ? "text-linkred" : "text-fg")}>{formatCurrency(totals.balance)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
