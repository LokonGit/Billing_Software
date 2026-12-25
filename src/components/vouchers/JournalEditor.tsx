"use client";
import { ButtonBar, FinalAmount } from "@/components/common/ButtonBar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertTriangle, Check, Plus, Printer, Save, Search, Trash2, X } from "lucide-react";
import type { Voucher } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { FieldWrapper } from "@/components/common/FormField";
import { Amt, DrCr } from "@/components/common/Amount";
import { Kbd } from "@/components/shortcuts/Kbd";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance } from "@/lib/ledger";
import { AccountingError, saveVoucher, validateVoucher, type VoucherDraft } from "@/lib/store/transactions";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { todayISO } from "@/utils/date";
import { formatCurrency, round2 } from "@/utils/format";
import { uid } from "@/utils/id";
import { cn } from "@/utils/cn";
import { LedgerSelect } from "./AccountSelect";
import { VoucherPreviewModal } from "./VoucherPrint";

interface Row { id: string; accountId: string; debit: string; credit: string; narration: string }
const blank = (): Row => ({ id: uid("jl"), accountId: "", debit: "", credit: "", narration: "" });
const n = (s: string) => round2(Number(s) || 0);

/** Journal voucher: any number of debit and credit lines that must agree. */
export function JournalEditor({ voucherId }: { voucherId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const books = useBooks();
  const existing = useVoucherStore((s) => (voucherId ? s.vouchers.find((v) => v.id === voucherId) : undefined));
  const peekNumber = useVoucherStore((s) => s.peekNumber);
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [narration, setNarration] = useState(existing?.narration ?? "");
  const [reference, setReference] = useState(existing?.reference ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    existing?.lines.length ? existing.lines.map((l) => ({ id: l.id, accountId: l.accountId, debit: l.debit ? String(l.debit) : "", credit: l.credit ? String(l.credit) : "", narration: l.narration ?? "" })) : [blank(), blank()],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [lastSaved, setLastSaved] = useState<Voucher | null>(null);
  const [printing, setPrinting] = useState<Voucher | null>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const dr = round2(rows.reduce((s, r) => s + n(r.debit), 0));
  const cr = round2(rows.reduce((s, r) => s + n(r.credit), 0));
  const diff = round2(dr - cr);
  const update = (i: number, patch: Partial<Row>) => { setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r))); setErrors([]); };

  const draft: VoucherDraft = {
    id: voucherId, number: existing?.number, type: "journal", date, status: "Posted", counterparty: "ledger", partyId: "", partyName: "", amount: dr, mode: "", accountId: "", toAccountId: "",
    reference, instrumentNo: "", instrumentDate: "", allocations: [],
    lines: rows.filter((r) => r.accountId).map((r) => ({ id: r.id, accountId: r.accountId, debit: n(r.debit), credit: n(r.credit), narration: r.narration })),
    narration,
  };

  const save = (andPrint = false) => {
    const errs = validateVoucher(draft, books);
    if (errs.length) return setErrors(errs);
    try {
      const { voucher } = saveVoucher(draft);
      toast.success(`Journal ${voucherId ? "updated" : "saved"}`, `${voucher.number} · ${formatCurrency(voucher.amount)}`);
      if (andPrint) setPrinting(voucher);
      if (voucherId) { if (!andPrint) router.push("/vouchers/journal"); }
      else { setLastSaved(voucher); setRows([blank(), blank()]); setNarration(""); setReference(""); }
    } catch (e) {
      setErrors(e instanceof AccountingError ? (e.details.length ? e.details : [e.message]) : [String(e)]);
    }
  };

  useShortcut("form.save", () => save());
  useShortcut("form.saveVoucher", () => save());
  useShortcut("form.savePrint", () => save(true));
  useShortcut("form.date", () => dateRef.current?.focus());
  useShortcut("form.addRow", () => setRows((r) => [...r, blank()]));
  useShortcut("form.close", () => router.push("/vouchers/journal"));

  /** Fills the balancing figure on a new line (Tally-style). */
  const balanceLine = (i: number) => {
    const r = rows[i];
    if (n(r.debit) || n(r.credit) || !diff) return;
    const others = rows.filter((_, j) => j !== i);
    const d = round2(others.reduce((s, x) => s + n(x.debit) - n(x.credit), 0));
    update(i, d > 0 ? { credit: String(d) } : { debit: String(-d) });
  };

  return (
    <div className="pb-4">
      <div className="cream-strip -mx-2 -mt-2 mb-2 flex flex-wrap items-center gap-3 border-b border-border px-3 py-1.5 sm:-mx-3 sm:-mt-3">
        <p className="text-[11px]"><Link href="/vouchers/journal" className="text-primary hover:underline">Journal Vouchers</Link> » {voucherId ? "Alter" : "Create"}</p>
        <h1 className="flex-1 text-center text-[17px] font-normal">Journal Voucher{voucherId ? " – Alteration" : ""}</h1>
        {lastSaved && (
          <span className="flex items-center gap-1.5 border border-green bg-surface px-2 py-0.5 text-[11px] font-bold text-green">
            <Check className="h-3.5 w-3.5" /> Saved {lastSaved.number}
            <button className="ml-1 underline" onClick={() => setPrinting(lastSaved)}>Print</button>
          </span>
        )}
      </div>

      <div className="card">
        <div className="grid gap-3 border-b border-border p-3 sm:grid-cols-4">
          <FieldWrapper label="Voucher No."><Input value={existing?.number ?? peekNumber("journal")} readOnly className="bg-surface-sunken font-mono" /></FieldWrapper>
          <FieldWrapper label={<span>Date <Kbd id="form.date" /></span>} required><Input ref={dateRef} type="date" value={date} min={books.booksBeginDate} onChange={(e) => setDate(e.target.value)} /></FieldWrapper>
          <FieldWrapper label="Reference" className="sm:col-span-2"><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional reference" /></FieldWrapper>
        </div>
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead>
              <tr><th className="w-8">#</th><th>Particulars (Ledger / Party / Bank)</th><th className="w-36 text-right">Current Bal.</th><th className="w-36 text-right">Debit</th><th className="w-36 text-right">Credit</th><th>Line narration</th><th className="w-10"></th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-fg-subtle">{i + 1}</td>
                  <td className="py-1"><LedgerSelect value={r.accountId} onChange={(id) => update(i, { accountId: id })} className="h-7" /></td>
                  <td className="amt text-xs">{r.accountId ? <DrCr value={accountBalance(books, r.accountId).closing} /> : ""}</td>
                  <td className="py-1"><input type="number" min={0} step="0.01" value={r.debit} onFocus={() => balanceLine(i)} onChange={(e) => update(i, { debit: e.target.value, credit: e.target.value ? "" : r.credit })} className="field-base h-7 text-right tabular-nums" placeholder="0.00" /></td>
                  <td className="py-1"><input type="number" min={0} step="0.01" value={r.credit} onChange={(e) => update(i, { credit: e.target.value, debit: e.target.value ? "" : r.debit })} className="field-base h-7 text-right tabular-nums" placeholder="0.00" /></td>
                  <td className="py-1"><input value={r.narration} onChange={(e) => update(i, { narration: e.target.value })} className="field-base h-7" /></td>
                  <td className="py-1 text-right"><Button variant="ghost" size="icon-sm" onClick={() => setRows((rs) => (rs.length > 2 ? rs.filter((_, j) => j !== i) : rs.map((x, j) => (j === i ? blank() : x))))} aria-label="Remove line"><Trash2 /></Button></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>
                  <Button size="sm" variant="secondary" onClick={() => setRows((rs) => [...rs, blank()])}><Plus /> Add line <Kbd id="form.addRow" /></Button>
                  <span className={cn("ml-3 text-xs font-medium", diff ? "text-red-700 dark:text-red-400" : "text-green")}>
                    {diff ? `Difference ${formatCurrency(Math.abs(diff))} (${diff > 0 ? "Dr" : "Cr"} excess)` : dr ? "Balanced" : ""}
                  </span>
                </td>
                <td className="amt"><Amt value={dr} /></td>
                <td className="amt"><Amt value={cr} /></td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="border-t border-border p-3">
          <FieldWrapper label="Narration"><Textarea rows={2} value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="e.g. Depreciation on furniture for the year" /></FieldWrapper>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="mt-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300" role="alert">
          <p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-4 w-4" /> The journal cannot be saved</p>
          <ul className="ml-5 mt-1 list-disc">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      <p className="mt-2 text-[11px] text-fg-muted">Tip: focusing the Debit cell of an empty line fills the balancing amount. Journals posted to a party are held on account in its ledger.</p>
      <ButtonBar right={<FinalAmount label="Dr / Cr Total" value={`${formatCurrency(dr)} / ${formatCurrency(cr)}`} />}>
        <Button onClick={() => save()}><Save /> Save <Kbd id="form.save" /></Button>
        <Button variant="secondary" onClick={() => save(true)}><Printer /> Save &amp; Print</Button>
        <Button variant="secondary" onClick={() => router.push("/vouchers/journal/new")} disabled={!voucherId}><Plus /> Add</Button>
        <Button variant="secondary" onClick={() => router.push("/vouchers/journal")}><Search /> Find</Button>
        <Button variant="secondary" onClick={() => router.push("/vouchers/journal")}><X /> Exit <Kbd id="form.close" /></Button>
      </ButtonBar>
      <VoucherPreviewModal voucher={printing} onClose={() => setPrinting(null)} />
    </div>
  );
}
