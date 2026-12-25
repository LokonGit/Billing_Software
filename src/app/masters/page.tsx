"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { NAVIGATION } from "@/constants/navigation";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useAccountStore } from "@/lib/store/useAccountStore";

export default function MastersPage() {
  const s = useMasterStore();
  const ledgerCount = useAccountStore((a) => a.ledgers.length);
  const counts: Record<string, string> = {
    "/masters/items": `${s.items.length} items`,
    "/masters/parties": `${s.parties.length} parties`,
    "/masters/ledgers": `${ledgerCount} ledgers`,
    "/masters/units": `${s.units.length} units`,
    "/masters/categories": `${s.categories.length} categories`,
    "/masters/taxes": `${s.taxRates.length} rates · ${s.hsnCodes.length} HSN`,
  };
  const children = NAVIGATION.find((n) => n.href === "/masters")?.children ?? [];
  return (
    <>
      <PageHeader title="Masters" description="Centralised reference data used across billing, inventory and reports." breadcrumbs={[{ label: "Home", href: "/dashboard" }, { label: "Masters" }]} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {children.map(({ label, href, icon: Icon, description }) => (
          <Link key={href} href={href} className="card group flex items-start gap-3 p-3 transition-colors hover:border-primary/50">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary-soft text-primary"><Icon className="h-4 w-4" /></span>
            <span className="flex-1">
              <span className="block font-bold text-fg">{label}</span>
              <span className="mt-0.5 block text-[12px] text-fg-muted">{description}</span>
              <span className="mt-1.5 block text-xs font-medium text-fg-subtle">{counts[href]}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </>
  );
}
