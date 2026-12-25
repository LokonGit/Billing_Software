"use client";
import Link from "next/link";
import { Suspense } from "react";
import { Settings2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { PartyList } from "@/components/masters/PartyList";

export default function PartyMasterPage() {
  return (
    <>
      <PageHeader
        title="Party Master"
        description="Debtors (sales parties) and creditors (purchase parties) with contact, tax, credit terms and live ledger balances."
        breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Party Master" }]}
        actions={
          <Link href="/settings/fields?module=party" className="inline-flex h-8 items-center gap-2 rounded px-3 text-[12px] font-medium text-fg-muted hover:bg-surface-sunken hover:text-fg">
            <Settings2 className="h-4 w-4" /> Customize Fields
          </Link>
        }
      />
      <Suspense>
        <PartyList />
      </Suspense>
    </>
  );
}
