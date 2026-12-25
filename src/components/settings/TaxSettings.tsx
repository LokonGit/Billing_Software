"use client";
import { useEffect, useState } from "react";
import type { TaxSettings as TaxSettingsType } from "@/types";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Toggle";
import { FieldWrapper } from "@/components/common/FormField";
import { TaxMasterPanel } from "@/components/masters/TaxMasterPanel";
import { useToast } from "@/context/ToastContext";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { SettingsSection } from "./SettingsSection";

/** GST configuration plus the shared tax-rate and HSN masters. */
export function TaxSettings() {
  const saved = useSettingsStore((s) => s.tax);
  const gstin = useSettingsStore((s) => s.general.gstin);
  const state = useSettingsStore((s) => s.general.state);
  const updateTax = useSettingsStore((s) => s.updateTax);
  const updateBill = useSettingsStore((s) => s.updateBill);
  const taxRates = useMasterStore((s) => s.taxRates);
  const updateField = useFieldStore((s) => s.updateField);
  const toast = useToast();
  const [form, setForm] = useState<TaxSettingsType>(saved);
  useEffect(() => setForm(saved), [saved]);
  const set = <K extends keyof TaxSettingsType>(k: K, v: TaxSettingsType[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  return (
    <div className="space-y-6">
      <SettingsSection
        title="GST Configuration"
        description={`Registered GSTIN ${gstin} · ${state}. Supplies to other states attract IGST.`}
        footer={
          <>
            <Button variant="secondary" disabled={!dirty} onClick={() => setForm(saved)}>Discard</Button>
            <Button disabled={!dirty} onClick={() => { updateTax(form); updateBill({ priceIncludesTax: form.defaultTaxType === "Inclusive" }); updateField("item", "item.hsn", { required: form.hsnMandatory }); updateField("item", "item.gstRate", { defaultValue: String(form.defaultGstRate) }); updateField("item", "item.taxType", { defaultValue: form.defaultTaxType }); toast.success("Tax settings saved", "Item Master defaults updated too."); }}>Save Changes</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><Switch checked={form.gstEnabled} onChange={(v) => set("gstEnabled", v)} label="GST enabled" description="Calculate CGST/SGST/IGST on bills." /></div>
          <FieldWrapper label="Default Tax Type" hint="Inclusive extracts GST from item rates on bills">
            <Select value={form.defaultTaxType} options={["Exclusive", "Inclusive"]} onChange={(e) => set("defaultTaxType", e.target.value as TaxSettingsType["defaultTaxType"])} />
          </FieldWrapper>
          <FieldWrapper label="Default GST Rate" hint="Used for new items">
            <Select value={String(form.defaultGstRate)} options={taxRates.map((t) => ({ value: String(t.rate), label: `${t.rate}%` }))} onChange={(e) => set("defaultGstRate", Number(e.target.value))} />
          </FieldWrapper>
          <FieldWrapper label="HSN Code Length" hint="Digits required on invoices (turnover based)">
            <Select value={String(form.hsnDigits)} options={["4", "6", "8"]} onChange={(e) => set("hsnDigits", Number(e.target.value) as 4 | 6 | 8)} />
          </FieldWrapper>
          <div className="flex items-end"><Switch checked={form.hsnMandatory} onChange={(v) => set("hsnMandatory", v)} label="HSN mandatory on items" /></div>
          <div className="sm:col-span-2"><Switch checked={form.compositionScheme} onChange={(v) => set("compositionScheme", v)} label="Composition scheme" description="Issue Bill of Supply instead of Tax Invoice (no GST charged)." /></div>
        </div>
      </SettingsSection>
      <TaxMasterPanel />
    </div>
  );
}
