"use client";
import { Suspense } from "react";
import { LedgerReport } from "@/components/reports/LedgerReport";

export default function Page() {
  return (
    <Suspense>
      <LedgerReport />
    </Suspense>
  );
}
