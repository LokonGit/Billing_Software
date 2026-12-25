"use client";
import { useParams } from "next/navigation";
import { AccountLedgerPage } from "@/components/banking/AccountLedgerPage";

export default function BankAccountPage() {
  const { id } = useParams<{ id: string }>();
  return <AccountLedgerPage key={id} id={id} />;
}
