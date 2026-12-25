"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Palette } from "lucide-react";
import type { BillSettings as BillSettingsType, BillType, RoundOffMode } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Toggle";
import { FieldWrapper } from "@/components/common/FormField";
import { BILL_TYPE_LIST } from "@/constants/bills";
import { PAYMENT_TERMS } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { useBillStore } from "@/lib/store/useBillStore";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { financialYear, todayISO } from "@/utils/date";
import { cn } from "@/utils/cn";
import { SettingsSection } from "./SettingsSection";

const ROUND: { value: RoundOffMode; label: string }[] = [
  { value: "nearest", label: "Nearest rupee" }, { value: "up", label: "Always up" }, { value: "down", label: "Always down" }, { value: "none", label: "No rounding" },
];

/** Numbering, defaults, rounding, notes and print layout for all bill types. */
export function BillSettings() {
  const saved = useSettingsStore((s) => s.bill);
  const general = useSettingsStore((s) => s.general);
  const updateBill = useSettingsStore((s) => s.updateBill);
  const counters = useBillStore((s) => s.counters);
  const banks = useAccountStore((s) => s.banks);
  const invoiceFormat = useSettingsStore((s) => s.invoice);
  const toast = useToast();
  const [form, setForm] = useState<BillSettingsType>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => setForm(saved), [saved]);

  const set = <K extends keyof BillSettingsType>(k: K, v: BillSettingsType[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const fy = financialYear(todayISO(), general.financialYearStart).label;
  const sample = (t: BillType) => `${form.prefixes[t]}${form.includeFinancialYear ? `${fy}/` : ""}${String(counters[t] + 1).padStart(form.padding, "0")}`;

  const save = () => {
    const e: Record<string, string> = {};
    for (const t of BILL_TYPE_LIST) if (!form.prefixes[t.type].trim()) e[t.type] = "Prefix required";
    if (form.padding < 1 || form.padding > 8) e.padding = "1 – 8 digits";
    if (form.defaultDueDays < 0 || form.defaultDueDays > 365) e.defaultDueDays = "0 – 365 days";
    setErrors(e);
    if (Object.keys(e).length) return toast.error("Please fix the highlighted fields");
    updateBill(form);
    toast.success("Bill settings saved", "New bills will use these defaults.");
  };

  const footer = <><Button variant="secondary" disabled={!dirty} onClick={() => setForm(saved)}>Discard</Button><Button disabled={!dirty} onClick={save}>Save Changes</Button></>;

  return (
    <div className="space-y-6">
      <SettingsSection title="Invoice Numbering" description="Prefix and sequence for every voucher type. The next number is previewed live.">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-sm border border-border">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-muted"><tr><th className="th">Voucher</th><th className="th">Prefix</th><th className="th">Next number</th></tr></thead>
              <tbody className="divide-y divide-border">
                {BILL_TYPE_LIST.map((m) => (
                  <tr key={m.type}>
                    <td className="px-4 py-2 font-medium">{m.label}</td>
                    <td className="px-4 py-2">
                      <Input value={form.prefixes[m.type]} invalid={Boolean(errors[m.type])} onChange={(e) => set("prefixes", { ...form.prefixes, [m.type]: e.target.value })} className="h-8 w-32 font-mono" />
                    </td>
                    <td className="px-4 py-2 font-mono text-primary">{sample(m.type)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Number Padding (digits)" error={errors.padding}>
              <Input type="number" min={1} max={8} value={form.padding} onChange={(e) => set("padding", Number(e.target.value))} />
            </FieldWrapper>
            <div className="flex items-end pb-1">
              <Switch checked={form.includeFinancialYear} onChange={(v) => set("includeFinancialYear", v)} label="Include financial year" description={`e.g. INV-${fy}/0001`} />
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Defaults & Calculation" description="Applied when a new bill is created.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldWrapper label="Default Payment Terms">
            <Select value={form.defaultPaymentTerms} options={PAYMENT_TERMS} onChange={(e) => { const t = e.target.value; set("defaultPaymentTerms", t); const n = Number(t.replace(/\D/g, "")); set("defaultDueDays", Number.isFinite(n) ? n : 0); }} />
          </FieldWrapper>
          <FieldWrapper label="Default Due Days" error={errors.defaultDueDays}>
            <Input type="number" min={0} value={form.defaultDueDays} onChange={(e) => set("defaultDueDays", Number(e.target.value))} />
          </FieldWrapper>
          <FieldWrapper label="Round Off" className="sm:col-span-2">
            <div className="inline-flex flex-wrap rounded-sm bg-surface-sunken p-0.5">
              {ROUND.map((r) => (
                <button key={r.value} onClick={() => set("roundOff", r.value)} className={cn("rounded-sm px-3 py-1.5 text-[12px] font-medium", form.roundOff === r.value ? "bg-surface text-fg shadow-sm" : "text-fg-muted")}>{r.label}</button>
              ))}
            </div>
          </FieldWrapper>
          <div className="sm:col-span-2">
            <Switch checked={form.priceIncludesTax} onChange={(v) => set("priceIncludesTax", v)} label="Rates include GST (tax-inclusive pricing)" description="When on, GST is extracted from the entered rate instead of added on top." />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Notes & Terms" description="Default remarks for new bills, and terms printed at the bottom of invoices.">
        <div className="space-y-4">
          <FieldWrapper label="Default Invoice Notes"><Textarea rows={2} value={form.defaultNotes} onChange={(e) => set("defaultNotes", e.target.value)} /></FieldWrapper>
          <FieldWrapper label="Terms & Conditions"><Textarea rows={4} value={form.terms} onChange={(e) => set("terms", e.target.value)} placeholder="Goods once sold will not be taken back." /></FieldWrapper>
        </div>
      </SettingsSection>

      <SettingsSection title="Bank Details on Invoice" description="Printed in the footer of sales invoices when the invoice format shows bank details." footer={footer}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FieldWrapper label="Bank Name & Branch"><Input value={form.bankName} onChange={(e) => set("bankName", e.target.value)} /></FieldWrapper>
            <FieldWrapper label="Account No."><Input value={form.accountNo} onChange={(e) => set("accountNo", e.target.value)} /></FieldWrapper>
            <FieldWrapper label="IFSC"><Input value={form.ifsc} onChange={(e) => set("ifsc", e.target.value.toUpperCase())} /></FieldWrapper>
            <FieldWrapper label="Account Holder"><Input value={form.accountHolder ?? ""} onChange={(e) => set("accountHolder", e.target.value)} /></FieldWrapper>
            <FieldWrapper label="UPI ID (optional)"><Input value={form.upiId ?? ""} onChange={(e) => set("upiId", e.target.value)} placeholder="name@bank" /></FieldWrapper>
          </div>
          <p className="text-[11px] text-fg-muted">Left blank, the default bank account from Bank &amp; Cash is printed. Also editable in Accessories → Bank Details &amp; Terms.</p>
          {banks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-fg-muted">Fill from bank account:</span>
              {banks.map((b) => (
                <Button key={b.id} size="sm" variant="secondary" onClick={() => setForm((f) => ({ ...f, bankName: [b.bankName, b.branch].filter(Boolean).join(", "), accountNo: b.accountNumber, ifsc: b.ifsc, accountHolder: b.accountHolder }))}>{b.name}</Button>
              ))}
            </div>
          )}
        </div>
      </SettingsSection>

      <SettingsSection title="Invoice Print Format" description="Layout, logo, colours, fonts, columns and sections of the printed bill and its PDF.">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px]">Active format: <b>{invoiceFormat.name}</b> · {invoiceFormat.paperSize} {invoiceFormat.orientation}</p>
          <Link href="/settings/invoice"><Button variant="secondary"><Palette /> Open Invoice Designer</Button></Link>
        </div>
      </SettingsSection>
    </div>
  );
}
