"use client";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { EmptyState } from "@/components/common/EmptyState";
import { JournalEditor } from "@/components/vouchers/JournalEditor";
import { VoucherEditor } from "@/components/vouchers/VoucherEditor";
import { isVoucherType } from "@/constants/accounts";
import { useVoucherStore } from "@/lib/store/useVoucherStore";

export default function EditVoucherPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const exists = useVoucherStore((s) => s.vouchers.some((v) => v.id === id && v.type === type));
  if (!isVoucherType(type)) notFound();
  if (!exists) {
    return (
      <div className="card">
        <EmptyState title="Voucher not found" description="It may have been deleted." action={<Link href={`/vouchers/${type}`} className="text-sm font-medium text-primary">Back to list</Link>} />
      </div>
    );
  }
  if (type === "journal") return <JournalEditor key={id} voucherId={id} />;
  return <VoucherEditor key={id} type={type} voucherId={id} />;
}
