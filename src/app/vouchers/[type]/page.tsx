"use client";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { VoucherList } from "@/components/vouchers/VoucherList";
import { isVoucherType, VOUCHER_TYPES } from "@/constants/accounts";
import { cn } from "@/utils/cn";

export default function VoucherTypePage() {
  const { type } = useParams<{ type: string }>();
  if (!isVoucherType(type)) notFound();
  const meta = VOUCHER_TYPES[type];
  return (
    <>
      <PageHeader
        title={meta.plural}
        description={meta.description}
        breadcrumbs={[{ label: "Transactions" }, { label: meta.plural }]}
        actions={
          <div className="inline-flex rounded border border-border bg-surface p-0.5 text-[12px]">
            {Object.values(VOUCHER_TYPES).map((m) => (
              <Link key={m.type} href={`/vouchers/${m.type}`} className={cn("rounded-sm px-2.5 py-1", m.type === type ? "bg-primary text-primary-fg" : "text-fg-muted hover:text-fg")}>{m.short}</Link>
            ))}
          </div>
        }
      />
      <VoucherList key={type} type={type} />
    </>
  );
}
