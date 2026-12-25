"use client";
import type { HsnCode, TaxRate } from "@/types";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { SimpleMasterTable } from "./SimpleMasterTable";

/** GST rates and HSN codes – shared by Masters → Tax Master and Settings → Tax. */
export function TaxMasterPanel() {
  const taxRates = useMasterStore((s) => s.taxRates);
  const hsnCodes = useMasterStore((s) => s.hsnCodes);
  const items = useMasterStore((s) => s.items);
  const upsertTaxRate = useMasterStore((s) => s.upsertTaxRate);
  const deleteTaxRate = useMasterStore((s) => s.deleteTaxRate);
  const upsertHsn = useMasterStore((s) => s.upsertHsn);
  const deleteHsn = useMasterStore((s) => s.deleteHsn);
  return (
    <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
      <SimpleMasterTable<TaxRate>
        title="GST Tax Rates"
        description="Rates available in item and bill dropdowns. CGST/SGST split automatically for intra-state supply."
        entityName="Tax Rate"
        rows={taxRates}
        onSave={upsertTaxRate}
        onDelete={deleteTaxRate}
        usage={(r) => items.filter((i) => i.gstRate === r.rate).length}
        fields={[
          { key: "name", label: "Name", required: true, unique: true, placeholder: "GST 18%" },
          { key: "rate", label: "Rate %", type: "number", required: true, unique: true, min: 0, max: 100, render: (r) => <span className="font-medium">{r.rate}%</span> },
          { key: "description", label: "Description", placeholder: "Optional" },
        ]}
      />
      <SimpleMasterTable<HsnCode>
        title="HSN Codes"
        description="Harmonized System codes with their default GST rate."
        entityName="HSN Code"
        rows={hsnCodes}
        onSave={upsertHsn}
        onDelete={deleteHsn}
        usage={(h) => items.filter((i) => i.hsn === h.code).length}
        fields={[
          { key: "code", label: "HSN Code", required: true, unique: true, placeholder: "8471", render: (h) => <span className="font-mono font-medium">{h.code}</span> },
          { key: "description", label: "Description", required: true },
          { key: "rate", label: "GST %", type: "number", required: true, min: 0, max: 100, render: (h) => `${h.rate}%` },
        ]}
      />
    </div>
  );
}
