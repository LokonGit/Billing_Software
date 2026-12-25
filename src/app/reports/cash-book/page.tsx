"use client";
import { Suspense } from "react";
import { CashBankBook } from "@/components/reports/CashBankBook";

export default function Page() {
  return <Suspense><CashBankBook kind="cash" /></Suspense>;
}
