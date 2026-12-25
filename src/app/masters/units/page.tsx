"use client";
import type { Unit } from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { SimpleMasterTable } from "@/components/masters/SimpleMasterTable";
import { useMasterStore } from "@/lib/store/useMasterStore";

export default function UnitsPage() {
  const units = useMasterStore((s) => s.units);
  const items = useMasterStore((s) => s.items);
  const upsertUnit = useMasterStore((s) => s.upsertUnit);
  const deleteUnit = useMasterStore((s) => s.deleteUnit);
  return (
    <>
      <PageHeader title="Units" description="Units of measurement used on items and invoices." breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Units" }]} />
      <SimpleMasterTable<Unit>
        title="Units of Measurement"
        entityName="Unit"
        rows={units}
        onSave={upsertUnit}
        onDelete={deleteUnit}
        usage={(u) => items.filter((i) => i.unit === u.symbol).length}
        fields={[
          { key: "name", label: "Unit Name", required: true, unique: true, placeholder: "Kilogram" },
          { key: "symbol", label: "Symbol", required: true, unique: true, placeholder: "Kg", render: (u) => <span className="font-mono">{u.symbol}</span> },
          { key: "decimals", label: "Decimal Places", type: "number", min: 0, max: 4 },
        ]}
      />
    </>
  );
}
