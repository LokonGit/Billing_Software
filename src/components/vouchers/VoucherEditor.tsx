"use client";
import { ButtonBar, FinalAmount } from "@/components/common/ButtonBar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Plus, Printer, Save, Search, Trash2, Wand2, X } from "lucide-react";
import type { Party, Voucher, VoucherAllocation, VoucherType } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { FieldWrapper } from "@/components/common/FormField";
import { Amt, DrCr } from "@/components/common/Amount";
import { StatusBadge } from "@/components/common/StatusBadge";
import { PartySelector } from "@/components/bills/PartySelector";
import { Kbd } from "@/components/shortcuts/Kbd";
import { INSTRUMENT_MODES, SYS, VOUCHER_TYPES } from "@/constants/accounts";
import { PAYMENT_MODES } from "@/constants/options";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance } from "@/lib/ledger";
import {
  AccountingError, autoAllocate, availableForVoucher, pendingDocsWithOwn, previewBooks, saveVoucher, validateVoucher, voucherSide, type VoucherDraft,
} from "@/lib/store/transactions";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { todayISO } from "@/utils/date";
import { amountInWords, formatCurrency, formatDate, formatNumber, round2 } from "@/utils/format";
import { uid } from "@/utils/id";
import { cn } from "@/utils/cn";
import { LedgerSelect, MoneyAccountSelect } from "./AccountSelect";
import { VoucherPreviewModal } from "./VoucherPrint";

interface LineRow { id: string; accountId: string; amount: string; narration: string }

interface FormState {
  date: string;
  counterparty: "party" | "ledger";
  partyId: string;
  partyName: string;
  amount: string;
  amountTouched: boolean;
  mode: string;
  accountId: string;
  toAccountId: string;
  reference: string;
  instrumentNo: string;
  instrumentDate: string;
  narration: string;
  allocations: Record<string, string>;
  lines: LineRow[];
}

const num = (s: string) => round2(Number(s) || 0);
const blankLine = (): LineRow => ({ id: uid("vl"), accountId: "", amount: "", narration: "" });

function fromVoucher(v: Voucher): FormState {
  return {
    date: v.date, counterparty: v.counterparty, partyId: v.partyId, partyName: v.partyName, amount: String(v.amount), amountTouched: true, mode: v.mode,
    accountId: v.accountId, toAccountId: v.toAccountId, reference: v.reference, instrumentNo: v.instrumentNo, instrumentDate: v.instrumentDate, narration: v.narration,
    allocations: Object.fromEntries(v.allocations.map((a) => [a.docId, String(a.amount)])),
    lines: v.lines.length ? v.lines.map((l) => ({ id: l.id, accountId: l.accountId, amount: String(l.debit || l.credit), narration: l.narration ?? "" })) : [blankLine()],
  };
}

/** Receipt, Payment and Contra voucher entry with bill-wise adjustment and advances. */
export function VoucherEditor({ type, voucherId, presetPartyId, presetFrom, presetTo }: { type: Exclude<VoucherType, "journal">; voucherId?: string; presetPartyId?: string; presetFrom?: string; presetTo?: string }) {
  const router = useRouter();
  const toast = useToast();
  const books = useBooks();
  const meta = VOUCHER_TYPES[type];
  const existing = useVoucherStore((s) => (voucherId ? s.vouchers.find((v) => v.id === voucherId) : undefined));
  const peekNumber = useVoucherStore((s) => s.peekNumber);
  const parties = useMasterStore((s) => s.parties);
  const accounting = useSettingsStore((s) => s.accounting);
  const isReceipt = type === "receipt";
  const isContra = type === "contra";
  const modes = accounting.enabledModes?.length ? accounting.enabledModes : PAYMENT_MODES;

  const accountForMode = (mode: string) => {
    if (mode === "Cash") return SYS.cash;
    const mapped = accounting.modeAccounts?.[mode];
    if (mapped && books.accounts.has(mapped)) return mapped;
    return [...books.accounts.values()].find((a) => a.kind === "bank" && a.status !== "Inactive")?.id ?? SYS.cash;
  };

  const blank = (): FormState => {
    const mode = isContra ? "Cash" : accounting.defaultMode || modes[0];
    const preset = presetPartyId ? parties.find((p) => p.id === presetPartyId) : undefined;
    const bankIds = [...books.accounts.values()].filter((a) => a.kind === "bank" && a.status !== "Inactive").map((a) => a.id);
    const validMoney = (id?: string) => (id && books.accounts.has(id) ? id : undefined);
    let from = validMoney(presetFrom) ?? SYS.cash;
    let to = validMoney(presetTo) ?? (from === SYS.cash ? accountForMode("NEFT/RTGS") : SYS.cash);
    if (presetFrom === "bank" && bankIds.length > 1) { from = bankIds[0]; to = bankIds[1]; }
    if (presetTo && !presetFrom) from = to === SYS.cash ? accountForMode("NEFT/RTGS") : SYS.cash;
    if (from === to) to = bankIds.find((b) => b !== from) ?? SYS.cash;
    return {
      date: todayISO(), counterparty: "party", partyId: preset?.id ?? "", partyName: preset?.name ?? "", amount: "", amountTouched: false, mode,
      accountId: isContra ? from : accountForMode(mode), toAccountId: isContra ? to : "",
      reference: "", instrumentNo: "", instrumentDate: "", narration: "", allocations: {}, lines: [blankLine()],
    };
  };

  const [form, setForm] = useState<FormState>(() => (existing ? fromVoucher(existing) : blank()));
  const [errors, setErrors] = useState<string[]>([]);
  const [lastSaved, setLastSaved] = useState<Voucher | null>(null);
  const [printing, setPrinting] = useState<Voucher | null>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const modeRef = useRef<HTMLSelectElement>(null);
  const accountRef = useRef<HTMLSelectElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<FormState>) => { setForm((f) => ({ ...f, ...patch })); setErrors([]); };

  const party = parties.find((p) => p.id === form.partyId);
  const position = form.partyId ? books.outstanding.positions.get(form.partyId) : undefined;
  const side = isContra ? "receivable" : voucherSide(type);
  const pending = useMemo(
    () => (form.counterparty === "party" && form.partyId && !isContra ? pendingDocsWithOwn(books, form.partyId, side, voucherId) : []),
    [books, form.counterparty, form.partyId, side, voucherId, isContra],
  );
  const allocated = round2(Object.entries(form.allocations).reduce((s, [id, v]) => (pending.some((d) => d.docId === id) ? s + num(v) : s), 0));
  const linesTotal = round2(form.lines.reduce((s, l) => s + num(l.amount), 0));

  // Amount follows allocations / ledger lines until the user types an amount.
  const effectiveAmount = form.amountTouched ? num(form.amount) : form.counterparty === "ledger" && !isContra ? linesTotal : allocated;
  const onAccount = round2(effectiveAmount - allocated);

  const draft = useMemo<VoucherDraft>(() => {
    const allocations: VoucherAllocation[] = Object.entries(form.allocations)
      .filter(([id, v]) => num(v) > 0 && pending.some((d) => d.docId === id))
      .map(([docId, v]) => ({ docId, amount: num(v) }));
    return {
      id: voucherId, number: existing?.number, type, date: form.date, status: "Posted", counterparty: isContra ? "ledger" : form.counterparty,
      partyId: form.counterparty === "party" && !isContra ? form.partyId : "", partyName: form.counterparty === "party" && !isContra ? form.partyName : "",
      amount: effectiveAmount, mode: form.mode, accountId: form.accountId, toAccountId: isContra ? form.toAccountId : "", reference: form.reference,
      instrumentNo: form.instrumentNo, instrumentDate: form.instrumentDate, allocations: isContra ? [] : allocations,
      lines: isContra || form.counterparty === "party" ? [] : form.lines.filter((l) => l.accountId).map((l) => ({ id: l.id, accountId: l.accountId, debit: isReceipt ? 0 : num(l.amount), credit: isReceipt ? num(l.amount) : 0, narration: l.narration })),
      narration: form.narration,
    };
  }, [form, pending, effectiveAmount, voucherId, existing, type, isContra, isReceipt]);

  const deferredDraft = useDeferredValue(draft);
  const preview = useMemo(() => {
    if (!(deferredDraft.amount > 0) || !deferredDraft.accountId) return null;
    try {
      const pb = previewBooks(deferredDraft);
      const id = deferredDraft.id ?? "__preview__";
      const entry = pb.journal.find((e) => e.sourceId === id);
      const moneyAfter = accountBalance(pb, deferredDraft.accountId).closing;
      const toAfter = deferredDraft.toAccountId ? accountBalance(pb, deferredDraft.toAccountId).closing : 0;
      const partyAfter = deferredDraft.partyId ? pb.outstanding.positions.get(deferredDraft.partyId)?.net ?? 0 : 0;
      return { entry, pb, moneyAfter, toAfter, partyAfter };
    } catch {
      return null;
    }
  }, [deferredDraft]);

  const pickParty = (p: Party) => {
    setForm((f) => ({ ...f, partyId: p.id, partyName: p.name, allocations: {} }));
    setErrors([]);
  };

  const onMode = (mode: string) => set({ mode, accountId: isContra ? form.accountId : accountForMode(mode) });

  const runAuto = () => {
    if (form.counterparty !== "party" || !form.partyId) return;
    const amount = form.amountTouched ? num(form.amount) : pending.reduce((s, d) => s + availableForVoucher(books, d.docId, voucherId), 0);
    const allocs = autoAllocate(books, form.partyId, type, amount, voucherId);
    set({ allocations: Object.fromEntries(allocs.map((a) => [a.docId, String(a.amount)])) });
  };

  const toggleDoc = (docId: string, on: boolean) => {
    const room = availableForVoucher(books, docId, voucherId);
    const others = round2(allocated - num(form.allocations[docId] ?? ""));
    const left = form.amountTouched ? Math.max(0, round2(num(form.amount) - others)) : room;
    const next = { ...form.allocations };
    if (on) next[docId] = String(round2(Math.min(room, left || room)));
    else delete next[docId];
    set({ allocations: next });
  };

  const save = (andPrint = false) => {
    const errs = validateVoucher(draft, books);
    if (errs.length) { setErrors(errs); return; }
    try {
      const { voucher, warning } = saveVoucher(draft);
      toast.success(`${meta.short} ${voucherId ? "updated" : "saved"}`, `${voucher.number} · ${formatCurrency(voucher.amount)}`);
      if (warning) toast.warning("Balance warning", warning);
      if (andPrint) setPrinting(voucher);
      if (voucherId) {
        if (!andPrint) router.push(`/vouchers/${type}`);
      } else {
        setLastSaved(voucher);
        setForm(blank());
        setTimeout(() => (isContra ? amountRef.current?.focus() : null), 0);
      }
    } catch (e) {
      if (e instanceof AccountingError) setErrors(e.details.length ? e.details : [e.message]);
      else setErrors([e instanceof Error ? e.message : "Could not save the voucher."]);
    }
  };

  useShortcut("form.save", () => save());
  useShortcut("form.saveVoucher", () => save());
  useShortcut("form.savePrint", () => save(true));
  useShortcut("form.date", () => dateRef.current?.focus());
  useShortcut("form.mode", () => modeRef.current?.focus());
  useShortcut("form.account", () => accountRef.current?.focus());
  useShortcut("form.autoAllocate", runAuto, !isContra && form.counterparty === "party");
  useShortcut("form.addRow", () => set({ lines: [...form.lines, blankLine()] }), !isContra && form.counterparty === "ledger");
  useShortcut("form.close", () => router.push(`/vouchers/${type}`));

  useEffect(() => {
    if (!voucherId && isContra) amountRef.current?.focus();
  }, [voucherId, isContra]);

  const number = existing?.number ?? peekNumber(type);
  const instrumentLabel = INSTRUMENT_MODES[form.mode];
  const fromLabel = isReceipt ? "Received From" : "Paid To";
  const moneyLabel = isContra ? "Transfer From (Cr)" : isReceipt ? "Deposited Into (Dr)" : "Paid From (Cr)";

  if (voucherId && existing?.status === "Cancelled") {
    return (
      <div className="card p-6">
        <p className="font-medium">{existing.number} is cancelled.</p>
        <p className="mt-1 text-fg-muted">Restore it from the voucher list to edit it again.</p>
        <Link href={`/vouchers/${type}`} className="mt-3 inline-block text-primary">← Back to {meta.plural}</Link>
      </div>
    );
  }

  return (
    <div className="pb-4">
      {/* Title strip */}
      <div className="cream-strip -mx-2 -mt-2 mb-2 flex flex-wrap items-center gap-3 border-b border-border px-3 py-1.5 sm:-mx-3 sm:-mt-3">
        <p className="text-[11px]"><Link href={`/vouchers/${type}`} className="text-primary hover:underline">{meta.plural}</Link> » {voucherId ? "Alter" : "Create"}</p>
        <h1 className="flex-1 text-center text-[17px] font-normal">{meta.label}{voucherId ? " – Alteration" : ""}</h1>
        {lastSaved && (
          <span className="flex items-center gap-1.5 border border-green bg-surface px-2 py-0.5 text-[11px] font-bold text-green">
            <Check className="h-3.5 w-3.5" /> Saved {lastSaved.number}
            <button className="ml-1 underline" onClick={() => setPrinting(lastSaved)}>Print</button>
            <Link className="underline" href={`/vouchers/${type}/${lastSaved.id}`}>Alter</Link>
          </span>
        )}
      </div>

      <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {/* Header */}
          <div className="card">
            <div className="grid gap-3 border-b border-border p-3 sm:grid-cols-4">
              <FieldWrapper label="Voucher No.">
                <Input value={number} readOnly className="bg-surface-sunken font-mono" />
              </FieldWrapper>
              <FieldWrapper label={<span>Date <Kbd id="form.date" /></span>} required>
                <Input ref={dateRef} type="date" value={form.date} min={books.booksBeginDate} onChange={(e) => set({ date: e.target.value })} />
              </FieldWrapper>
              <FieldWrapper label={<span>Mode <Kbd id="form.mode" /></span>}>
                <Select ref={modeRef} value={form.mode} onChange={(e) => onMode(e.target.value)} options={isContra ? ["Cash", ...modes.filter((m) => m !== "Cash")] : modes} />
              </FieldWrapper>
              <FieldWrapper label="Amount" required>
                <Input
                  ref={amountRef}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.amountTouched ? form.amount : effectiveAmount ? String(effectiveAmount) : ""}
                  placeholder={isContra ? "0.00" : "Auto from bills"}
                  onChange={(e) => set({ amount: e.target.value, amountTouched: e.target.value !== "" })}
                  onBlur={() => {
                    // Settings → Accounting Preferences: adjust a typed amount against the oldest bills automatically.
                    if (accounting.autoAllocate && form.amountTouched && num(form.amount) > 0 && allocated === 0 && pending.length) runAuto();
                  }}
                  className="text-right font-bold tabular-nums"
                />
              </FieldWrapper>
            </div>

            {isContra ? (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                <FieldWrapper label={<span>{moneyLabel} <Kbd id="form.account" /></span>} required>
                  <MoneyAccountSelect ref={accountRef} value={form.accountId} onChange={(id) => set({ accountId: id })} exclude={form.toAccountId} />
                </FieldWrapper>
                <FieldWrapper label="Transfer To (Dr)" required>
                  <MoneyAccountSelect value={form.toAccountId} onChange={(id) => set({ toAccountId: id })} exclude={form.accountId} />
                </FieldWrapper>
                <p className="text-[11px] text-fg-muted sm:col-span-2">
                  {contraKind(form.accountId, form.toAccountId)} — the amount leaves <b>{books.accounts.get(form.accountId)?.name ?? "…"}</b> and is added to <b>{books.accounts.get(form.toAccountId)?.name ?? "…"}</b>.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="label mb-0">{fromLabel} <span className="text-red-500">*</span></span>
                    <div className="inline-flex rounded border border-border p-px text-xs">
                      {(["party", "ledger"] as const).map((c) => (
                        <button key={c} type="button" onClick={() => set({ counterparty: c, allocations: {} })} className={cn("rounded-sm px-2 py-0.5", form.counterparty === c ? "bg-primary text-primary-fg" : "text-fg-muted hover:text-fg")}>
                          {c === "party" ? "Party (bill-wise)" : "Other ledger"}
                        </button>
                      ))}
                    </div>
                  </div>
                  {form.counterparty === "party" ? (
                    <PartySelector value={form.partyName} role={isReceipt ? "Debtor" : "Creditor"} onSelect={pickParty} />
                  ) : (
                    <p className="flex h-8 items-center text-[11px] text-fg-muted">{isReceipt ? "Credit the ledgers below (e.g. interest received, capital introduced)." : "Debit the ledgers below (e.g. rent, salary, electricity)."}</p>
                  )}
                </div>
                <FieldWrapper label={<span>{moneyLabel} <Kbd id="form.account" /></span>} required className="sm:col-span-2">
                  <MoneyAccountSelect ref={accountRef} value={form.accountId} onChange={(id) => set({ accountId: id })} />
                </FieldWrapper>
              </div>
            )}

            <div className="grid gap-3 border-t border-border p-3 sm:grid-cols-4">
              <FieldWrapper label={instrumentLabel ?? "Instrument No."}>
                <Input value={form.instrumentNo} onChange={(e) => set({ instrumentNo: e.target.value })} placeholder={form.mode === "Cash" ? "—" : instrumentLabel ?? "Cheque / UTR"} disabled={form.mode === "Cash"} />
              </FieldWrapper>
              <FieldWrapper label={form.mode === "Cheque" ? "Cheque Date" : "Instrument Date"}>
                <Input type="date" value={form.instrumentDate} onChange={(e) => set({ instrumentDate: e.target.value })} disabled={form.mode === "Cash"} />
              </FieldWrapper>
              <FieldWrapper label="Reference" className="sm:col-span-2">
                <Input value={form.reference} onChange={(e) => set({ reference: e.target.value })} placeholder="Transaction reference / remarks" />
              </FieldWrapper>
            </div>
          </div>

          {/* Party details */}
          {!isContra && form.counterparty === "party" && party && (
            <div className="card grid gap-x-6 gap-y-1 px-3 py-2 text-xs sm:grid-cols-4">
              <Detail k="Category" v={<StatusBadge status={party.type} />} />
              <Detail k="GSTIN" v={<span className="font-mono">{party.gstin || "Unregistered"}</span>} />
              <Detail k="Contact" v={`${party.contactPerson ? `${party.contactPerson} · ` : ""}${party.mobile}`} />
              <Detail k="Address" v={[party.city, party.state].filter(Boolean).join(", ")} />
            </div>
          )}

          {/* Bill-wise allocation */}
          {!isContra && form.counterparty === "party" && (
            <div className="card">
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
                <h3 className="font-bold">Bill-wise Details</h3>
                <span className="text-[11px] text-fg-muted">Pending {isReceipt ? "sales invoices & debit balances" : "purchase bills & credit balances"} of the party</span>
                <Button size="sm" variant="secondary" className="ml-auto" onClick={runAuto} disabled={!form.partyId || !pending.length}>
                  <Wand2 /> Auto-adjust (oldest first) <Kbd id="form.autoAllocate" />
                </Button>
                {Object.keys(form.allocations).length > 0 && <Button size="sm" variant="ghost" onClick={() => set({ allocations: {} })}>Clear</Button>}
              </div>
              {!form.partyId ? (
                <p className="px-3 py-6 text-center text-fg-muted">Select a party to see pending bills. <Kbd id="form.party" /></p>
              ) : pending.length === 0 ? (
                <p className="px-3 py-6 text-center text-fg-muted">No pending bills — the whole amount will be recorded as an <b>advance (on account)</b>.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-grid">
                    <thead>
                      <tr>
                        <th className="w-8"></th>
                        <th>Bill No.</th>
                        <th>Date</th>
                        <th>Due</th>
                        <th className="text-right">Bill Amount</th>
                        <th className="text-right">{isReceipt ? "Received" : "Paid"}</th>
                        <th className="text-right">Outstanding</th>
                        <th className="w-36 text-right">Adjust Now</th>
                        <th className="text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pending.map((d) => {
                        const room = availableForVoucher(books, d.docId, voucherId);
                        const val = form.allocations[d.docId] ?? "";
                        const checked = num(val) > 0;
                        const over = num(val) - room > 0.004;
                        return (
                          <tr key={d.docId} className={cn(checked && "bg-primary-soft/40")}>
                            <td><input type="checkbox" checked={checked} onChange={(e) => toggleDoc(d.docId, e.target.checked)} aria-label={`Adjust ${d.number}`} className="h-3.5 w-3.5 accent-[rgb(var(--primary))]" /></td>
                            <td className="font-medium">{d.href ? <Link href={d.href} className="hover:text-primary hover:underline">{d.number}</Link> : d.number}<span className="ml-1 text-[11px] text-fg-subtle">{d.kind !== "Sales" && d.kind !== "Purchase" ? d.kind : ""}</span></td>
                            <td>{formatDate(d.date)}</td>
                            <td className={cn(d.overdueDays > 0 && "text-red-700 dark:text-red-400")}>{formatDate(d.dueDate)}{d.overdueDays > 0 && <span className="ml-1 text-[11px]">({d.overdueDays}d)</span>}</td>
                            <td className="amt"><Amt value={d.amount} /></td>
                            <td className="amt"><Amt value={round2(d.amount - room)} blankZero /></td>
                            <td className="amt font-medium"><Amt value={room} /></td>
                            <td className="py-1">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={val}
                                onChange={(e) => set({ allocations: { ...form.allocations, [d.docId]: e.target.value } })}
                                className={cn("field-base h-7 text-right tabular-nums", over && "field-error")}
                                placeholder="0.00"
                                aria-label={`Amount to adjust against ${d.number}`}
                              />
                            </td>
                            <td className="amt"><Amt value={round2(room - num(val))} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={4}>Total</td>
                        <td className="amt"><Amt value={pending.reduce((s, d) => s + d.amount, 0)} /></td>
                        <td></td>
                        <td className="amt"><Amt value={pending.reduce((s, d) => s + availableForVoucher(books, d.docId, voucherId), 0)} /></td>
                        <td className="amt"><Amt value={allocated} /></td>
                        <td className="amt"><Amt value={round2(pending.reduce((s, d) => s + availableForVoucher(books, d.docId, voucherId), 0) - allocated)} /></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Ledger lines */}
          {!isContra && form.counterparty === "ledger" && (
            <div className="card">
              <div className="flex items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
                <h3 className="font-bold">Ledger Accounts ({isReceipt ? "Cr" : "Dr"})</h3>
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => set({ lines: [...form.lines, blankLine()] })}><Plus /> Add line <Kbd id="form.addRow" /></Button>
              </div>
              <table className="table-grid">
                <thead><tr><th>Particulars (Ledger)</th><th className="w-40 text-right">Amount</th><th>Line narration</th><th className="w-10"></th></tr></thead>
                <tbody>
                  {form.lines.map((l, i) => (
                    <tr key={l.id}>
                      <td className="py-1"><LedgerSelect value={l.accountId} onChange={(id) => set({ lines: form.lines.map((x, j) => (j === i ? { ...x, accountId: id } : x)) })} filter={(a) => a.kind === "ledger"} className="h-7" /></td>
                      <td className="py-1"><input type="number" min={0} step="0.01" value={l.amount} onChange={(e) => set({ lines: form.lines.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) })} className="field-base h-7 text-right tabular-nums" placeholder="0.00" /></td>
                      <td className="py-1"><input value={l.narration} onChange={(e) => set({ lines: form.lines.map((x, j) => (j === i ? { ...x, narration: e.target.value } : x)) })} className="field-base h-7" /></td>
                      <td className="py-1 text-right"><Button variant="ghost" size="icon-sm" onClick={() => set({ lines: form.lines.length > 1 ? form.lines.filter((_, j) => j !== i) : [blankLine()] })} aria-label="Remove line"><Trash2 /></Button></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td>Total</td><td className="amt"><Amt value={linesTotal} /></td><td colSpan={2}></td></tr></tfoot>
              </table>
            </div>
          )}

          <div className="card p-3">
            <FieldWrapper label="Narration">
              <Textarea rows={2} value={form.narration} onChange={(e) => set({ narration: e.target.value })} placeholder={isContra ? "e.g. Cash deposited into bank" : isReceipt ? "e.g. Received against invoices SB-001, SB-002" : "e.g. Paid against bill PB-014"} />
            </FieldWrapper>
            {effectiveAmount > 0 && <p className="mt-1.5 text-[11px] text-fg-muted">Amount in words: <span className="font-medium text-fg">{amountInWords(effectiveAmount)}</span></p>}
          </div>

          {errors.length > 0 && (
            <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[12px] text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300" role="alert">
              <p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="h-4 w-4" /> The voucher cannot be saved</p>
              <ul className="ml-5 mt-1 list-disc">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
        </div>

        {/* Side panel */}
        <aside className="space-y-3">
          {!isContra && form.counterparty === "party" && (
            <div className="card">
              <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Party Position</p>
              {position ? (
                <dl className="divide-y divide-border text-[12px]">
                  <Row k="Sales outstanding (receivable)" v={<Amt value={position.receivable} />} />
                  <Row k="Purchase outstanding (payable)" v={<Amt value={position.payable} />} />
                  <Row k="Advance received (on account)" v={<Amt value={position.advanceReceived} />} />
                  <Row k="Advance paid (on account)" v={<Amt value={position.advancePaid} />} />
                  <Row k="Ledger balance" v={<DrCr value={position.net} colored />} strong />
                  {preview && <Row k="Balance after this voucher" v={<DrCr value={preview.partyAfter} colored />} strong />}
                </dl>
              ) : (
                <p className="px-3 py-4 text-fg-muted">No party selected.</p>
              )}
            </div>
          )}

          <div className="card">
            <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Summary</p>
            <dl className="divide-y divide-border">
              <Row k={isContra ? "Amount transferred" : isReceipt ? "Amount received" : "Amount paid"} v={<Amt value={effectiveAmount} />} strong />
              {!isContra && form.counterparty === "party" && (
                <>
                  <Row k="Adjusted against bills" v={<Amt value={allocated} />} />
                  <Row k={isReceipt ? "On account (advance received)" : "On account (advance paid)"} v={<Amt value={onAccount} className={onAccount > 0 ? "text-amber-700 dark:text-amber-400" : ""} />} />
                </>
              )}
              {preview && (
                <>
                  <Row k={`${books.accounts.get(draft.accountId)?.name ?? "Account"} after`} v={<DrCr value={preview.moneyAfter} />} />
                  {isContra && draft.toAccountId && <Row k={`${books.accounts.get(draft.toAccountId)?.name} after`} v={<DrCr value={preview.toAfter} />} />}
                </>
              )}
            </dl>
            {!isContra && form.counterparty === "party" && onAccount > 0.004 && (
              <p className="border-t border-border bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                {formatCurrency(onAccount)} is not adjusted against any bill and will be held as an advance. It can be adjusted later by altering this voucher.
              </p>
            )}
            {!isContra && form.counterparty === "party" && onAccount < -0.004 && (
              <p className="border-t border-border bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-300">Bills adjusted exceed the voucher amount by {formatCurrency(-onAccount)}.</p>
            )}
          </div>

          <div className="card">
            <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Accounting Entry</p>
            {preview?.entry ? (
              <table className="w-full text-[12px]">
                <thead><tr className="text-[11px] text-fg-subtle"><th className="px-3 py-1 text-left font-medium">Ledger</th><th className="px-2 py-1 text-right font-medium">Dr</th><th className="px-3 py-1 text-right font-medium">Cr</th></tr></thead>
                <tbody>
                  {preview.entry.postings.map((p) => (
                    <tr key={p.id} className="border-t border-border">
                      <td className={cn("px-3 py-1", p.credit > 0 && "pl-6")}>{p.credit > 0 ? "To " : ""}{preview.pb.accounts.get(p.account)?.name ?? p.account}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{p.debit ? formatNumber(p.debit, 2) : ""}</td>
                      <td className="px-3 py-1 text-right tabular-nums">{p.credit ? formatNumber(p.credit, 2) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="px-3 py-4 text-[11px] text-fg-muted">Enter the amount and account to see the double entry that will be posted.</p>
            )}
          </div>
        </aside>
      </div>

      <ButtonBar right={<FinalAmount label="Voucher Amt" value={formatCurrency(effectiveAmount)} />}>
        <Button onClick={() => save()}><Save /> Save <Kbd id="form.save" /></Button>
        <Button variant="secondary" onClick={() => save(true)}><Printer /> Save &amp; Print <Kbd id="form.savePrint" /></Button>
        <Button variant="secondary" onClick={() => router.push(`/vouchers/${type}/new`)} disabled={!voucherId}><Plus /> Add</Button>
        <Button variant="secondary" onClick={() => router.push(`/vouchers/${type}`)}><Search /> Find</Button>
        <Button variant="secondary" onClick={() => router.push(`/vouchers/${type}`)}><X /> Exit <Kbd id="form.close" /></Button>
      </ButtonBar>
      <VoucherPreviewModal voucher={printing} onClose={() => setPrinting(null)} />
    </div>
  );
}

function contraKind(from: string, to: string) {
  if (from === SYS.cash && to && to !== SYS.cash) return "Cash deposit into bank";
  if (to === SYS.cash && from && from !== SYS.cash) return "Cash withdrawal from bank";
  if (from && to) return "Bank to bank transfer";
  return "Transfer";
}

function Detail({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 py-0.5">
      <span className="shrink-0 text-fg-subtle">{k}</span>
      <span className="truncate text-fg">{v}</span>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 px-3 py-1.5", strong && "font-bold")}>
      <dt className={cn("text-[12px]", strong ? "text-fg" : "text-fg-muted")}>{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}
