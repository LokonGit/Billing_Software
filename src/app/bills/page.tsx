"use client";
import { PageHeader } from "@/components/common/PageHeader";
import { BillList } from "@/components/bills/BillList";

export default function AllBillsPage() {
  return (
    <>
      <PageHeader title="All Bills" description="Every sales, purchase and return voucher in one place." breadcrumbs={[{ label: "Home", href: "/dashboard" }, { label: "Bills" }]} />
      <BillList />
    </>
  );
}
