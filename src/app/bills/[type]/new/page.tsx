"use client";
import { notFound, useParams } from "next/navigation";
import { BillEditor } from "@/components/bills/BillEditor";
import { isBillType } from "@/constants/bills";

export default function NewBillPage() {
  const { type } = useParams<{ type: string }>();
  if (!isBillType(type)) notFound();
  return <BillEditor key={type} type={type} />;
}
