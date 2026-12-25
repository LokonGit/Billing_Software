"use client";
import { useEffect, useState } from "react";
import type { BankAccount, BankAccountType } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { FieldWrapper, FormInput, FormSelect } from "@/components/common/FormField";
import { Switch } from "@/components/ui/Toggle";
import { useToast } from "@/context/ToastContext";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { formatDate } from "@/utils/format";

const TYPES: BankAccountType[] = ["Current", "Savings", "Overdraft", "Cash Credit", "Fixed Deposit"];

type Form = { name: string; bankName: string; accountHolder: string; accountNumber: string; ifsc: string; branch: string; type: BankAccountType; openingBalance: string; obSide: "Dr" | "Cr"; status: "Active" | "Inactive"; isDefault: boolean };

/** Add / edit a bank account. The opening balance is as on the books-beginning date. */
export function BankFormModal({ open, bank, onClose, onSaved }: { open: boolean; bank?: BankAccount | null; onClose: () => void; onSaved?: (b: BankAccount) => void }) {
  const upsertBank = useAccountStore((s) => s.upsertBank);
  const company = useSettingsStore((s) => s.general.companyName);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  const toast = useToast();
  const [f, setF] = useState<Form>(() => blank());
  const [errors, setErrors] = useState<Record<string, string>>({});
  function blank(): Form {
    return { name: "", bankName: "", accountHolder: company, accountNumber: "", ifsc: "", branch: "", type: "Current", openingBalance: "", obSide: "Dr", status: "Active", isDefault: false };
  }
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setF(bank ? {
      name: bank.name, bankName: bank.bankName, accountHolder: bank.accountHolder, accountNumber: bank.accountNumber, ifsc: bank.ifsc, branch: bank.branch, type: bank.type,
      openingBalance: bank.openingBalance ? String(Math.abs(bank.openingBalance)) : "", obSide: bank.openingBalance < 0 ? "Cr" : "Dr", status: bank.status, isDefault: Boolean(bank.isDefault),
    } : blank());
  }, [open, bank]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));
  const save = () => {
    const e: Record<string, string> = {};
    if (!f.bankName.trim()) e.bankName = "Bank name is required";
    if (f.accountNumber && !/^[0-9A-Za-z]{6,20}$/.test(f.accountNumber.trim())) e.accountNumber = "6–20 letters/digits, no spaces";
    if (f.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc.trim().toUpperCase())) e.ifsc = "Invalid IFSC (e.g. HDFC0001234)";
    if (f.openingBalance && !(Number(f.openingBalance) >= 0)) e.openingBalance = "Enter a positive amount and choose Dr/Cr";
    setErrors(e);
    if (Object.keys(e).length) return;
    const amount = Number(f.openingBalance) || 0;
    const saved = upsertBank({
      id: bank?.id, name: f.name.trim() || `${f.bankName.trim()} – ${f.type} A/c`, bankName: f.bankName.trim(), accountHolder: f.accountHolder.trim(), accountNumber: f.accountNumber.trim(),
      ifsc: f.ifsc.trim().toUpperCase(), branch: f.branch.trim(), type: f.type, openingBalance: f.obSide === "Cr" ? -amount : amount, status: f.status, isDefault: f.isDefault,
    });
    toast.success(bank ? "Bank account updated" : "Bank account added", saved.name);
    onSaved?.(saved);
    onClose();
  };

  return (
    <CustomModal open={open} onClose={onClose} size="lg" title={bank ? "Alter Bank Account" : "Create Bank Account"} description="Balances are calculated from vouchers; only the opening balance is entered here."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <FormInput label="Bank Name" required value={f.bankName} error={errors.bankName} onChange={(e) => set({ bankName: e.target.value })} placeholder="e.g. HDFC Bank" />
        <FormSelect label="Account Type" options={TYPES} value={f.type} onChange={(e) => set({ type: e.target.value as BankAccountType })} />
        <FormInput label="Ledger Name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={f.bankName ? `${f.bankName} – ${f.type} A/c` : "Shown in vouchers & reports"} wrapperClassName="col-span-2" />
        <FormInput label="Account Holder" value={f.accountHolder} onChange={(e) => set({ accountHolder: e.target.value })} />
        <FormInput label="Account Number" value={f.accountNumber} error={errors.accountNumber} onChange={(e) => set({ accountNumber: e.target.value })} className="font-mono" />
        <FormInput label="IFSC" value={f.ifsc} error={errors.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} className="font-mono uppercase" maxLength={11} />
        <FormInput label="Branch" value={f.branch} onChange={(e) => set({ branch: e.target.value })} />
        <FieldWrapper label={`Opening Balance as on ${formatDate(begin)}`} error={errors.openingBalance}>
          <div className="flex">
            <input type="number" min={0} step="0.01" className="field-base rounded-r-none text-right tabular-nums" value={f.openingBalance} onChange={(e) => set({ openingBalance: e.target.value })} placeholder="0.00" />
            <select className="field-base w-20 rounded-l-none border-l-0" value={f.obSide} onChange={(e) => set({ obSide: e.target.value as "Dr" | "Cr" })} aria-label="Dr or Cr">
              <option value="Dr">Dr</option><option value="Cr">Cr (OD)</option>
            </select>
          </div>
        </FieldWrapper>
        <FormSelect label="Status" options={["Active", "Inactive"]} value={f.status} onChange={(e) => set({ status: e.target.value as "Active" | "Inactive" })} />
        <div className="col-span-2 flex items-center gap-2 pt-1">
          <Switch checked={f.isDefault} onChange={(v) => set({ isDefault: v })} label="Default bank account" size="sm" />
          <span className="text-[11px] text-fg-muted">Used for bank payment modes unless a specific account is mapped in Settings → Payment Modes.</span>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </CustomModal>
  );
}
