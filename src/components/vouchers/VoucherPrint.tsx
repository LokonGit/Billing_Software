"use client";
import { createPortal } from "react-dom";
import { Download, Printer } from "lucide-react";
import type { Voucher } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { VOUCHER_TYPES } from "@/constants/accounts";
import { useBooks } from "@/hooks/useBusinessData";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { printPage } from "@/utils/export";
import { amountInWords, formatCurrency, formatDate, formatNumber } from "@/utils/format";

/** Printable receipt / payment / contra / journal voucher (always light). */
export function VoucherPrint({ voucher }: { voucher: Voucher }) {
  const general = useSettingsStore((s) => s.general);
  const showSignatures = useSettingsStore((s) => s.reports.showSignatures);
  const books = useBooks();
  const party = useMasterStore((s) => s.parties.find((p) => p.id === voucher.partyId));
  const meta = VOUCHER_TYPES[voucher.type];
  const entry = books.journal.find((e) => e.sourceId === voucher.id);
  const name = (id: string) => books.accounts.get(id)?.name ?? id;
  const docs = voucher.allocations.map((a) => ({ a, doc: books.outstanding.docs.get(a.docId) }));
  const adjusted = voucher.allocations.reduce((s, a) => s + a.amount, 0);

  return (
    <div className="statement mx-auto max-w-[190mm] bg-white text-[11.5px] leading-snug text-slate-900">
      <div className="flex items-start justify-between border-b-2 border-slate-800 pb-2">
        <div>
          <p className="text-[17px] font-bold">{general.companyName}</p>
          <p className="whitespace-pre-line text-slate-600">{[general.address, [general.city, general.state, general.pin].filter(Boolean).join(", ")].filter(Boolean).join("\n")}</p>
          <p className="text-slate-600">{[general.gstin && `GSTIN: ${general.gstin}`, general.phone && `Ph: ${general.phone}`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-right">
          <p className="text-[15px] font-bold uppercase tracking-wide">{meta.label}</p>
          <p>No. <b>{voucher.number}</b></p>
          <p>Date: <b>{formatDate(voucher.date)}</b></p>
          {voucher.status === "Cancelled" && <p className="mt-1 font-bold text-red-700">CANCELLED</p>}
        </div>
      </div>

      {(voucher.type === "receipt" || voucher.type === "payment") && (
        <p className="mt-3 text-[12.5px] leading-relaxed">
          {voucher.type === "receipt" ? "Received with thanks from " : "Paid to "}
          <b>{voucher.counterparty === "party" ? voucher.partyName : voucher.lines.map((l) => name(l.accountId)).join(", ")}</b>
          {party?.city ? `, ${party.city}` : ""} the sum of <b>{formatCurrency(voucher.amount)}</b> ({amountInWords(voucher.amount)}) by <b>{voucher.mode}</b>
          {voucher.instrumentNo ? <> ({voucher.mode === "Cheque" ? "Cheque" : "Ref"} No. <b>{voucher.instrumentNo}</b>{voucher.instrumentDate ? ` dt. ${formatDate(voucher.instrumentDate)}` : ""})</> : null}
          {" "}{voucher.type === "receipt" ? "into" : "from"} <b>{name(voucher.accountId)}</b>.
        </p>
      )}
      {voucher.type === "contra" && (
        <p className="mt-3 text-[12.5px]">Transfer of <b>{formatCurrency(voucher.amount)}</b> ({amountInWords(voucher.amount)}) from <b>{name(voucher.accountId)}</b> to <b>{name(voucher.toAccountId)}</b>{voucher.instrumentNo ? ` · Ref ${voucher.instrumentNo}` : ""}.</p>
      )}

      {docs.length > 0 && (
        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr className="border-y border-slate-400 bg-slate-100 text-left text-[10.5px] uppercase">
              <th className="px-2 py-1">Against Bill</th><th className="px-2 py-1">Bill Date</th><th className="px-2 py-1 text-right">Bill Amount</th><th className="px-2 py-1 text-right">Adjusted</th>
            </tr>
          </thead>
          <tbody>
            {docs.map(({ a, doc }) => (
              <tr key={a.docId} className="border-b border-slate-200">
                <td className="px-2 py-1">{doc?.number ?? a.docId}</td><td className="px-2 py-1">{doc ? formatDate(doc.date) : ""}</td>
                <td className="px-2 py-1 text-right tabular-nums">{doc ? formatNumber(doc.amount, 2) : ""}</td><td className="px-2 py-1 text-right tabular-nums">{formatNumber(a.amount, 2)}</td>
              </tr>
            ))}
            {voucher.amount - adjusted > 0.004 && (
              <tr className="border-b border-slate-200"><td className="px-2 py-1 italic" colSpan={3}>On account (advance)</td><td className="px-2 py-1 text-right tabular-nums">{formatNumber(voucher.amount - adjusted, 2)}</td></tr>
            )}
          </tbody>
        </table>
      )}

      {entry && (
        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr className="border-y border-slate-400 bg-slate-100 text-left text-[10.5px] uppercase">
              <th className="px-2 py-1">Particulars</th><th className="w-32 px-2 py-1 text-right">Debit</th><th className="w-32 px-2 py-1 text-right">Credit</th>
            </tr>
          </thead>
          <tbody>
            {entry.postings.map((p) => (
              <tr key={p.id} className="border-b border-slate-200">
                <td className={p.credit ? "px-2 py-1 pl-8" : "px-2 py-1"}>{p.credit ? "To " : ""}{name(p.account)}{p.debit ? " Dr" : ""}</td>
                <td className="px-2 py-1 text-right tabular-nums">{p.debit ? formatNumber(p.debit, 2) : ""}</td>
                <td className="px-2 py-1 text-right tabular-nums">{p.credit ? formatNumber(p.credit, 2) : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-y-2 border-slate-800 font-bold">
              <td className="px-2 py-1">Total</td>
              <td className="px-2 py-1 text-right tabular-nums">{formatNumber(entry.postings.reduce((s, p) => s + p.debit, 0), 2)}</td>
              <td className="px-2 py-1 text-right tabular-nums">{formatNumber(entry.postings.reduce((s, p) => s + p.credit, 0), 2)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      {voucher.narration && <p className="mt-3"><span className="text-slate-500">Narration: </span>{voucher.narration}</p>}
      {voucher.reference && <p><span className="text-slate-500">Reference: </span>{voucher.reference}</p>}

      {showSignatures !== false && (
        <div className="mt-12 grid grid-cols-3 gap-6 text-center text-[10.5px] text-slate-600">
          <div className="border-t border-slate-400 pt-1">Prepared by</div>
          <div className="border-t border-slate-400 pt-1">{voucher.type === "receipt" ? "Received by" : "Receiver's Signature"}</div>
          <div className="border-t border-slate-400 pt-1">For {general.companyName}<br />Authorised Signatory</div>
        </div>
      )}
    </div>
  );
}

export function VoucherPreviewModal({ voucher, onClose }: { voucher: Voucher | null; onClose: () => void }) {
  return (
    <CustomModal
      open={Boolean(voucher)}
      onClose={onClose}
      size="xl"
      title="Voucher Print Preview"
      description={voucher ? `${voucher.number} · ${formatCurrency(voucher.amount)}` : undefined}
      bodyClassName="bg-slate-100 p-4 sm:p-6 dark:bg-slate-900"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button variant="secondary" onClick={() => printPage("doc")}><Download /> Save as PDF</Button>
          <Button onClick={() => printPage("doc")}><Printer /> Print</Button>
        </>
      }
    >
      {voucher && (
        <div className="rounded bg-white p-6 sm:p-8">
          <VoucherPrint voucher={voucher} />
        </div>
      )}
      {voucher && typeof document !== "undefined" && createPortal(<div className="print-portal"><VoucherPrint voucher={voucher} /></div>, document.body)}
    </CustomModal>
  );
}
