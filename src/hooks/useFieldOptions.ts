"use client";
import { useMemo } from "react";
import { INDIAN_STATES, PAYMENT_TERMS, WAREHOUSES } from "@/constants/options";
import type { OptionsContext } from "@/lib/dynamicFields";
import { useMasterStore } from "@/lib/store/useMasterStore";

/** Runtime option lists for dropdowns that are backed by master data. */
export function useFieldOptions(): OptionsContext {
  const categories = useMasterStore((s) => s.categories);
  const units = useMasterStore((s) => s.units);
  const taxRates = useMasterStore((s) => s.taxRates);
  return useMemo(
    () => ({
      categories: categories.map((c) => c.name),
      units: units.map((u) => u.symbol),
      taxRates: taxRates.map((t) => String(t.rate)),
      states: INDIAN_STATES,
      warehouses: WAREHOUSES,
      paymentTerms: PAYMENT_TERMS,
    }),
    [categories, units, taxRates],
  );
}
