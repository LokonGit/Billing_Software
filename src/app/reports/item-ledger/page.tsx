"use client";
import { Suspense } from "react";
import { ItemLedger } from "@/components/reports/ItemLedger";

export default function Page() {
  return <Suspense><ItemLedger /></Suspense>;
}
