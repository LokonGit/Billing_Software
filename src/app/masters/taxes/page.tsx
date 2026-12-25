"use client";
import { PageHeader } from "@/components/common/PageHeader";
import { TaxMasterPanel } from "@/components/masters/TaxMasterPanel";

export default function TaxMasterPage() {
  return (
    <>
      <PageHeader title="Tax Master" description="GST rates and HSN codes applied to items and invoices." breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Tax Master" }]} />
      <TaxMasterPanel />
    </>
  );
}
