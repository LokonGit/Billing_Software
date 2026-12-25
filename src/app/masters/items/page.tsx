"use client";
import Link from "next/link";
import { Suspense } from "react";
import { Settings2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { ItemList } from "@/components/masters/ItemList";

export default function ItemMasterPage() {
  return (
    <>
      <PageHeader
        title="Item Master"
        description="Centralised list of products with pricing, tax and inventory details."
        breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Item Master" }]}
        actions={
          <Link href="/settings/fields?module=item" className="inline-flex h-9 items-center gap-2 rounded-sm px-3 text-sm font-medium text-fg-muted hover:bg-surface-sunken hover:text-fg">
            <Settings2 className="h-4 w-4" /> Customize Fields
          </Link>
        }
      />
      <Suspense>
        <ItemList />
      </Suspense>
    </>
  );
}
