"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import type { AccountingSettings as AccountingSettingsType, InventoryMethod, ReportPreferences, VoucherType } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Checkbox, Switch } from "@/components/ui/Toggle";
import { DrCr } from "@/components/common/Amount";
import { FieldWrapper } from "@/components/common/FormField";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BankFormModal } from "@/components/banking/BankFormModal";
import { SYS, VOUCHER_TYPES } from "@/constants/accounts";
import { PAYMENT_MODES } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { valueInventory } from "@/lib/inventory";
import { accountBalance } from "@/lib/ledger";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useBillStore } from "@/lib/store/useBillStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { financialYear, todayISO } from "@/utils/date";
import { formatCurrency, formatDate } from "@/utils/format";
import type { BankAccount } from "@/types";
import { SettingsSection } from "./SettingsSection";

/** Local editable copy of the accounting settings with Save / Discard. */
function useAccountingForm() {
  const saved = useSettingsStore((s) => s.accounting);
  const update = useSettingsStore((s) => s.updateAccounting);
  const [form, setForm] = useState<AccountingSettingsType>(saved);
  useEffect(() => setForm(saved), [saved]);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  return { saved, form, setForm, dirty, save: () => update(form), discard: () => setForm(saved) };
}

function Footer({ dirty, onSave, onDiscard }: { dirty: boolean; onSave: () => void; onDiscard: () => void }) {
  return <><Button variant="secondary" size="sm" disabled={!dirty} onClick={onDiscard}>Discard</Button><Button size="sm" disabled={!dirty} onClick={onSave}>Save Changes</Button></>;
}

// ---------------------------------------------------------------------------
// Financial year, accounting preferences, inventory valuation
// ---------------------------------------------------------------------------

export function AccountingSettings() {
  const { form, setForm, dirty, save, discard, saved } = useAccountingForm();
  const general = useSettingsStore((s) => s.general);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const [fyStart, setFyStart] = useState(general.financialYearStart);
  useEffect(() => setFyStart(general.financialYearStart), [general.financialYearStart]);
  const toast = useToast();
  const items = useMasterStore((s) => s.items);
  const adjustments = useMasterStore((s) => s.adjustments);
  const bills = useBillStore((s) => s.bills);
  const [error, setError] = useState("");

  // Closing stock under both methods, so the effect of the choice is visible before saving.
  const compare = useMemo(() => {
    const val = (method: InventoryMethod) => {
      const v = valueInventory(items, bills, adjustments, { method, booksBeginDate: saved.booksBeginDate, companyState: general.state });
      let total = 0;
      for (const list of v.movements.values()) total += list.length ? list[list.length - 1].balanceValue : 0;
      return total;
    };
    return { FIFO: val("FIFO"), WAC: val("WAC") };
  }, [items, bills, adjustments, saved.booksBeginDate, general.state]);

  const fy = financialYear(todayISO(), fyStart);
  const allDirty = dirty || fyStart !== general.financialYearStart;
  const onSave = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.booksBeginDate)) return setError("Enter a valid date");
    if (form.booksBeginDate > todayISO()) return setError("Books cannot begin in the future");
    setError("");
    save();
    if (fyStart !== general.financialYearStart) updateGeneral({ financialYearStart: fyStart });
    toast.success("Accounting settings saved", "All reports have been recalculated.");
  };
  const footer = <Footer dirty={allDirty} onSave={onSave} onDiscard={() => { discard(); setFyStart(general.financialYearStart); setError(""); }} />;

  return (
    <div className="space-y-4">
      <SettingsSection title="Financial Year" description="Reports default to the current financial year. Opening balances of all ledgers, parties, banks and stock are dated on the books-beginning date." footer={footer}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldWrapper label="Financial year starts in" hint={`Current year: ${fy.label} (${formatDate(fy.from)} – ${formatDate(fy.to)})`}>
            <Select value={fyStart} onChange={(e) => setFyStart(e.target.value as "April" | "January")} options={[{ value: "April", label: "April (Indian FY: Apr – Mar)" }, { value: "January", label: "January (calendar year)" }]} />
          </FieldWrapper>
          <FieldWrapper label="Books beginning from" error={error} hint="Opening balances are posted on this date">
            <Input type="date" value={form.booksBeginDate} onChange={(e) => setForm({ ...form, booksBeginDate: e.target.value })} invalid={!!error} />
          </FieldWrapper>
        </div>
      </SettingsSection>

      <SettingsSection title="Inventory Valuation" description="Method used to value closing stock and cost of goods sold. Stock is always valued at cost, never at selling price. Changing it re-values every period immediately." footer={footer}>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["WAC", "FIFO"] as const).map((m) => (
            <label key={m} className={`flex cursor-pointer gap-2.5 rounded border p-3 ${form.inventoryMethod === m ? "border-primary bg-primary-soft/40" : "border-border hover:bg-surface-muted"}`}>
              <input type="radio" name="inv" className="mt-0.5" checked={form.inventoryMethod === m} onChange={() => setForm({ ...form, inventoryMethod: m })} />
              <span>
                <span className="block font-medium">{m === "WAC" ? "Weighted Average Cost" : "First In, First Out (FIFO)"}</span>
                <span className="block text-[11px] text-fg-muted">{m === "WAC" ? "Each issue is costed at the running average cost of stock on hand." : "Issues are costed from the oldest purchase lots first."}</span>
                <span className="mt-1 block text-xs">Closing stock today: <b className="tabular-nums">{formatCurrency(compare[m])}</b></span>
              </span>
            </label>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection title="Accounting Preferences" description="Behaviour of receipt, payment and contra vouchers." footer={footer}>
        <div className="space-y-3">
          <Switch checked={form.autoAllocate} onChange={(v) => setForm({ ...form, autoAllocate: v })} label="Adjust receipts and payments against bills automatically" description="When you type an amount, it is allocated to the oldest pending bills first. You can still change the allocation before saving (F8 re-runs it)." />
          <Switch checked={form.warnNegativeCash} onChange={(v) => setForm({ ...form, warnNegativeCash: v })} label="Warn when cash or a bank account goes negative" description="Shown after saving a payment or contra voucher that overdraws the account." />
        </div>
      </SettingsSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Voucher numbering and payment modes
// ---------------------------------------------------------------------------

export function VoucherSettings() {
  const { form, setForm, dirty, save, discard } = useAccountingForm();
  const bill = useSettingsStore((s) => s.bill);
  const general = useSettingsStore((s) => s.general);
  const counters = useVoucherStore((s) => s.counters);
  const books = useBooks();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fy = financialYear(todayISO(), general.financialYearStart).label;
  const sample = (t: VoucherType) => `${form.voucherPrefixes[t]}${bill.includeFinancialYear ? `${fy}/` : ""}${String((counters[t] ?? 0) + 1).padStart(bill.padding, "0")}`;
  const money = [...books.accounts.values()].filter((a) => (a.kind === "bank" || a.kind === "cash") && a.status !== "Inactive");

  const onSave = () => {
    const e: Record<string, string> = {};
    for (const t of Object.keys(VOUCHER_TYPES) as VoucherType[]) if (!form.voucherPrefixes[t]?.trim()) e[t] = "Prefix required";
    if (!form.enabledModes.length) e.modes = "Enable at least one payment mode";
    if (!form.enabledModes.includes(form.defaultMode)) e.modes = "The default mode must be enabled";
    setErrors(e);
    if (Object.keys(e).length) return toast.error("Please fix the highlighted fields");
    save();
    toast.success("Voucher settings saved");
  };
  const footer = <Footer dirty={dirty} onSave={onSave} onDiscard={() => { discard(); setErrors({}); }} />;
  const toggleMode = (m: string, on: boolean) => setForm({ ...form, enabledModes: on ? PAYMENT_MODES.filter((x) => x === m || form.enabledModes.includes(x)) : form.enabledModes.filter((x) => x !== m) });

  return (
    <div className="space-y-4">
      <SettingsSection title="Voucher Numbering" description="Prefix for receipt, payment, contra and journal vouchers. Numbers are allocated automatically and never reused; padding and the financial-year part follow Bill Settings." footer={footer}>
        <table className="table-grid rounded border border-border">
          <thead><tr><th>Voucher type</th><th className="w-40">Prefix</th><th className="w-48">Next number</th></tr></thead>
          <tbody>
            {(Object.keys(VOUCHER_TYPES) as VoucherType[]).map((t) => (
              <tr key={t}>
                <td className="font-medium">{VOUCHER_TYPES[t].label}</td>
                <td>
                  <Input className="h-7" value={form.voucherPrefixes[t] ?? ""} invalid={!!errors[t]} onChange={(e) => setForm({ ...form, voucherPrefixes: { ...form.voucherPrefixes, [t]: e.target.value.toUpperCase() } })} />
                </td>
                <td className="font-mono text-xs">{sample(t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-fg-muted">Sales, purchase and note numbering is in <Link href="/settings/billing" className="text-primary hover:underline">Bill Settings</Link>.</p>
      </SettingsSection>

      <SettingsSection title="Default Payment Modes" description="Modes offered on bills and vouchers, the default mode, and the cash or bank account each mode posts to by default (it can be changed on every entry)." footer={footer}>
        {errors.modes && <p className="mb-2 text-xs text-red-700 dark:text-red-400">{errors.modes}</p>}
        <table className="table-grid rounded border border-border">
          <thead><tr><th className="w-20">Enabled</th><th>Mode</th><th className="w-20 text-center">Default</th><th className="w-64">Posts to</th></tr></thead>
          <tbody>
            {PAYMENT_MODES.map((m) => {
              const on = form.enabledModes.includes(m);
              return (
                <tr key={m}>
                  <td><Checkbox checked={on} onChange={(v) => toggleMode(m, v)} /></td>
                  <td className={on ? "font-medium" : "text-fg-subtle"}>{m}</td>
                  <td className="text-center"><input type="radio" name="defaultMode" disabled={!on} checked={form.defaultMode === m} onChange={() => setForm({ ...form, defaultMode: m })} aria-label={`Default ${m}`} /></td>
                  <td>
                    <select
                      className="field-base h-7"
                      disabled={!on}
                      value={form.modeAccounts[m] ?? (m === "Cash" ? SYS.cash : "")}
                      onChange={(e) => setForm({ ...form, modeAccounts: { ...form.modeAccounts, [m]: e.target.value } })}
                    >
                      <option value="">Default bank account</option>
                      {money.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </SettingsSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bank accounts and cash
// ---------------------------------------------------------------------------

export function BankCashSettings() {
  const banks = useAccountStore((s) => s.banks);
  const ledgers = useAccountStore((s) => s.ledgers);
  const setDefaultBank = useAccountStore((s) => s.setDefaultBank);
  const setCashOpening = useAccountStore((s) => s.setCashOpening);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  const books = useBooks();
  const toast = useToast();
  const [editing, setEditing] = useState<{ open: boolean; bank?: BankAccount | null }>({ open: false });
  const cashOpening = Number(ledgers.find((l) => l.id === SYS.cash)?.openingBalance) || 0;
  const [cash, setCash] = useState(String(cashOpening));
  useEffect(() => setCash(String(cashOpening)), [cashOpening]);
  const cashBal = accountBalance(books, SYS.cash).closing;

  return (
    <div className="space-y-4">
      <SettingsSection title="Bank Accounts" description="Every bank account is a ledger under Bank Accounts. Balances are always computed from transactions; only the opening balance is entered here.">
        <div className="mb-2 flex justify-end gap-2">
          <Link href="/banking" className="inline-flex h-8 items-center rounded border border-border px-3 text-[12px] hover:bg-surface-muted">Open Banking</Link>
          <Button size="sm" onClick={() => setEditing({ open: true, bank: null })}><Plus /> Add Bank Account</Button>
        </div>
        <table className="table-grid rounded border border-border">
          <thead><tr><th className="w-16 text-center">Default</th><th>Bank</th><th className="w-36 text-right">Opening</th><th className="w-36 text-right">Current</th><th className="w-20">Status</th><th className="w-12"></th></tr></thead>
          <tbody>
            {banks.map((b) => (
              <tr key={b.id}>
                <td className="text-center"><input type="radio" name="defaultBank" checked={!!b.isDefault} disabled={b.status !== "Active"} onChange={() => { setDefaultBank(b.id); toast.success(`${b.name} is now the default bank`); }} aria-label={`Make ${b.name} default`} /></td>
                <td><Link href={`/banking/${b.id}`} className="font-medium hover:text-primary hover:underline">{b.name}</Link><span className="block text-[11px] text-fg-muted">{b.bankName} · {b.accountNumber ? `A/c …${b.accountNumber.slice(-4)}` : "—"} · {b.ifsc}</span></td>
                <td className="amt"><DrCr value={Number(b.openingBalance) || 0} /></td>
                <td className="amt font-medium"><DrCr value={accountBalance(books, b.id).closing} /></td>
                <td><StatusBadge status={b.status} /></td>
                <td><Button variant="ghost" size="icon" onClick={() => setEditing({ open: true, bank: b })} title="Edit"><Pencil /></Button></td>
              </tr>
            ))}
            {banks.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-fg-muted">No bank accounts yet.</td></tr>}
          </tbody>
        </table>
      </SettingsSection>

      <SettingsSection
        title="Cash Settings"
        description="Opening cash-in-hand on the books-beginning date. The current balance comes from cash sales, receipts, payments and bank deposits / withdrawals."
        footer={
          <Button size="sm" disabled={Number(cash) === cashOpening || Number.isNaN(Number(cash))} onClick={() => { setCashOpening(Number(cash)); toast.success("Opening cash updated", "Capital and all reports were recalculated."); }}>Save Changes</Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldWrapper label={`Opening cash as on ${formatDate(begin)}`} hint="Cannot be negative">
            <Input type="number" min={0} step="0.01" value={cash} onChange={(e) => setCash(e.target.value)} invalid={Number(cash) < 0} />
          </FieldWrapper>
          <FieldWrapper label="Current cash-in-hand">
            <div className="flex h-8 items-center gap-3"><DrCr value={cashBal} /><Link href="/reports/cash-book" className="text-xs text-primary hover:underline">Cash Book</Link></div>
          </FieldWrapper>
        </div>
      </SettingsSection>
      <BankFormModal open={editing.open} bank={editing.bank} onClose={() => setEditing({ open: false })} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Report preferences
// ---------------------------------------------------------------------------

export function ReportSettings() {
  const saved = useSettingsStore((s) => s.reports);
  const update = useSettingsStore((s) => s.updateReports);
  const toast = useToast();
  const [form, setForm] = useState<ReportPreferences>(saved);
  useEffect(() => setForm(saved), [saved]);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (patch: Partial<ReportPreferences>) => setForm((f) => ({ ...f, ...patch }));
  const footer = <Footer dirty={dirty} onSave={() => { update(form); toast.success("Report preferences saved"); }} onDiscard={() => setForm(saved)} />;
  return (
    <div className="space-y-4">
      <SettingsSection title="Report Preferences" description="Defaults for every report and the dashboard." footer={footer}>
        <div className="space-y-4">
          <FieldWrapper label="Default report period">
            <Select value={form.defaultPeriod} onChange={(e) => set({ defaultPeriod: e.target.value as ReportPreferences["defaultPeriod"] })} options={[{ value: "fy", label: "Current financial year (to date)" }, { value: "quarter", label: "Current quarter" }, { value: "month", label: "Current month" }, { value: "last30", label: "Last 30 days" }]} />
          </FieldWrapper>
          <Switch checked={form.showZeroBalances} onChange={(v) => set({ showZeroBalances: v })} label="Show ledgers with zero balance in the Trial Balance" />
          <Switch checked={form.maskDashboardFigures} onChange={(v) => set({ maskDashboardFigures: v })} label="Hide amounts on the dashboard until revealed" description="Useful at a shared counter: figures appear only after clicking “Show amounts”." />
          <Switch checked={form.showSignatures} onChange={(v) => set({ showSignatures: v })} label="Print signature lines (Prepared / Checked / Authorised) on reports" />
          <Switch checked={form.showPageNumbers} onChange={(v) => set({ showPageNumbers: v })} label="Print page numbers (Page X of Y)" />
        </div>
      </SettingsSection>
    </div>
  );
}
