"use client";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { BillEditor } from "@/components/bills/BillEditor";
import { EmptyState } from "@/components/common/EmptyState";
import { isBillType } from "@/constants/bills";
import { useBillStore } from "@/lib/store/useBillStore";

export default function EditBillPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const exists = useBillStore((s) => s.bills.some((b) => b.id === id && b.type === type));
  if (!isBillType(type)) notFound();
  if (!exists) {
    return (
      <div className="card">
        <EmptyState title="Bill not found" description="It may have been deleted." action={<Link href={`/bills/${type}`} className="text-sm font-medium text-primary">Back to list</Link>} />
      </div>
    );
  }
  return <BillEditor key={id} type={type} billId={id} />;
}
