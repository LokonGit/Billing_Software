"use client";
import { Suspense } from "react";
import { FieldManager } from "@/components/settings/FieldManager";

export default function Page() {
  return (
    <Suspense>
      <FieldManager />
    </Suspense>
  );
}
