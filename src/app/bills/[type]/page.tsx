"use client";
import { notFound, useParams } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { BillList } from "@/components/bills/BillList";
import { BILL_TYPES, isBillType } from "@/constants/bills";

const DESCRIPTIONS = {
  sales: "Tax invoices raised to customers.",
  purchase: "Bills received from suppliers.",
  "sales-return": "Credit notes for goods returned by customers.",
  "purchase-return": "Debit notes for goods returned to suppliers.",
};

export default function BillTypePage() {
  const { type } = useParams<{ type: string }>();
  if (!isBillType(type)) notFound();
  return (
    <>
      <PageHeader title={BILL_TYPES[type].plural} description={DESCRIPTIONS[type]} breadcrumbs={[{ label: "Bills", href: "/bills" }, { label: BILL_TYPES[type].plural }]} />
      <BillList key={type} type={type} />
    </>
  );
}
