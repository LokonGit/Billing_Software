"use client";
import { notFound, useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { JournalEditor } from "@/components/vouchers/JournalEditor";
import { VoucherEditor } from "@/components/vouchers/VoucherEditor";
import { isVoucherType } from "@/constants/accounts";

function NewVoucher() {
  const { type } = useParams<{ type: string }>();
  const params = useSearchParams();
  if (!isVoucherType(type)) notFound();
  if (type === "journal") return <JournalEditor key="new" />;
  const from = params.get("bank") ? "bank" : params.get("from") ?? undefined;
  return <VoucherEditor key={`${type}-${params.toString()}`} type={type} presetPartyId={params.get("party") ?? undefined} presetFrom={from} presetTo={params.get("to") ?? undefined} />;
}

export default function NewVoucherPage() {
  return (
    <Suspense>
      <NewVoucher />
    </Suspense>
  );
}
