"use client";
import { Fragment, useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { BillLine, FieldConfig, FieldValue, Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { DynamicFieldInput } from "@/components/common/DynamicFieldInput";
import { applyLineChange, calcLine, emptyLine, type CalcOptions } from "@/lib/billing";
import { defaultValues, resolveOptions, visibleFields } from "@/lib/dynamicFields";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { formatCurrency, formatNumber } from "@/utils/format";
import { uid } from "@/utils/id";
import { cn } from "@/utils/cn";
import { ItemSelector } from "./ItemSelector";

const WIDTHS: Record<string, string> = {
  itemName: "min-w-[15rem]", itemCode: "min-w-[7.5rem]", hsn: "min-w-[5.5rem]", description: "min-w-[10rem]", qty: "min-w-[5rem]", unit: "min-w-[4.5rem]",
  rate: "min-w-[6.5rem]", discountPct: "min-w-[4.5rem]", discountAmt: "min-w-[6rem]", gstRate: "min-w-[4.5rem]",
};
const NUMERIC = new Set(["qty", "rate", "discountPct", "discountAmt", "gstRate", "taxable", "cgst", "sgst", "igst", "total"]);
const TOTALS = new Set(["qty", "discountAmt", "taxable", "cgst", "sgst", "igst", "total"]);

export interface BillItemsTableProps {
  lines: BillLine[];
  onChange: (lines: BillLine[]) => void;
  columns: FieldConfig[];
  priceField: "salesPrice" | "purchasePrice";
  calc: CalcOptions;
  errors?: Record<string, Record<string, string>>;
  readOnly?: boolean;
}

/** Editable invoice grid. Columns, labels, order and custom columns come from the item-table field config. */
export function BillItemsTable({ lines, onChange, columns, priceField, calc, errors = {}, readOnly }: BillItemsTableProps) {
  const optionCtx = useFieldOptions();
  const cols = useMemo(() => visibleFields(columns), [columns]);
  const customDefaults = useMemo(() => defaultValues(columns.filter((c) => !c.system)), [columns]);
  const calcs = useMemo(() => lines.map((l) => calcLine(l, calc)), [lines, calc]);

  const update = (index: number, key: string, value: FieldValue) => {
    const next = [...lines];
    next[index] = applyLineChange(next[index], key, value);
    onChange(next);
  };

  const selectItem = (index: number, item: Item) => {
    const next = [...lines];
    const prev = next[index];
    const rate = Number(item[priceField]) || 0;
    const qty = Number(prev.qty) || 1;
    const discountPct = priceField === "salesPrice" ? Number(item.discount) || 0 : 0;
    next[index] = {
      ...prev,
      itemId: item.id, itemName: item.name, itemCode: item.code, hsn: item.hsn, unit: item.unit, description: item.description,
      rate, gstRate: Number(item.gstRate) || 0, qty, discountPct, discountAmt: Math.round(qty * rate * discountPct) / 100,
    };
    if (index === next.length - 1) next.push(emptyLine(uid("ln"), customDefaults));
    onChange(next);
  };

  const addRow = () => onChange([...lines, emptyLine(uid("ln"), customDefaults)]);
  const removeRow = (index: number) => {
    const next = lines.filter((_, i) => i !== index);
    onChange(next.length ? next : [emptyLine(uid("ln"), customDefaults)]);
  };

  const sum = (key: string) =>
    lines.reduce((s, l, i) => s + (l.itemId || l.itemName ? (key === "qty" ? Number(l.qty) || 0 : Number((calcs[i] as unknown as Record<string, number>)[key] ?? 0)) : 0), 0);

  const computedValue = (i: number, key: string) => (calcs[i] as unknown as Record<string, number>)[key] ?? 0;

  return (
    <div>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full border-collapse text-[12px]">
          <thead className="border-y border-border bg-surface-muted">
            <tr>
              <th className="th w-10 px-3 text-center">#</th>
              {cols.map((c) => (
                <th key={c.id} className={cn("th whitespace-nowrap px-2", NUMERIC.has(c.key) || c.type === "number" || c.type === "decimal" ? "text-right" : "text-left", WIDTHS[c.key])}>
                  {c.label}
                  {c.required && !c.computed && <span className="ml-0.5 text-red-500">*</span>}
                </th>
              ))}
              {!readOnly && <th className="th w-10 px-2" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lines.map((line, i) => {
              const rowErr = errors[line.id] ?? {};
              return (
                <tr key={line.id} className="group align-top hover:bg-surface-muted/60">
                  <td className="px-3 py-2 text-center text-xs text-fg-subtle tabular-nums leading-8">{i + 1}</td>
                  {cols.map((c) => {
                    const err = rowErr[c.key];
                    let cell: React.ReactNode;
                    if (c.key === "itemName") {
                      cell = readOnly ? <span className="block py-1.5 font-medium">{line.itemName}</span> : (
                        <ItemSelector value={line.itemName} priceField={priceField} invalid={Boolean(err)} onSelect={(item) => selectItem(i, item)} onTextChange={(t) => update(i, "itemName", t)} />
                      );
                    } else if (c.computed) {
                      const v = computedValue(i, c.key);
                      cell = <span className={cn("block py-1.5 text-right tabular-nums", c.key === "total" ? "font-bold text-fg" : "text-fg-muted")}>{line.itemId || line.itemName ? formatNumber(v, 2) : "—"}</span>;
                    } else if (readOnly) {
                      const v = line[c.key];
                      cell = <span className={cn("block py-1.5", NUMERIC.has(c.key) && "text-right tabular-nums")}>{Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v ?? "—") || "—"}</span>;
                    } else {
                      const field: FieldConfig = c.system && NUMERIC.has(c.key) ? { ...c, type: "decimal" } : c;
                      cell = (
                        <DynamicFieldInput compact field={field} value={line[c.key]} options={resolveOptions(c, optionCtx)} invalid={Boolean(err)} onChange={(v) => update(i, c.key, v)} />
                      );
                    }
                    return (
                      <td
                        key={c.id}
                        className={cn("px-2 py-1.5", WIDTHS[c.key])}
                        title={err}
                        // Keyboard: Enter skips columns filled from Item Master, starts at Qty after an item is picked,
                        // and Enter on an empty item cell leaves the grid.
                        data-enter-skip={c.key === "itemCode" || c.key === "unit" || c.key === "hsn" ? "" : undefined}
                        data-after-pick={c.key === "qty" ? "" : undefined}
                        data-row-lead={c.key === "itemName" ? "" : undefined}
                      >
                        {cell}
                        {err && <p className="mt-0.5 text-[11px] text-red-600">{err}</p>}
                      </td>
                    );
                  })}
                  {!readOnly && (
                    <td className="px-2 py-1.5">
                      <button type="button" onClick={() => removeRow(i)} className="flex h-8 w-8 items-center justify-center rounded-sm text-fg-subtle opacity-60 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/40" aria-label={`Remove row ${i + 1}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-border bg-surface-muted text-[12px] font-bold">
            <tr>
              <td className="px-3 py-2.5" />
              {cols.map((c, idx) => (
                <Fragment key={c.id}>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {idx === 0 ? <span className="block text-left text-[12px] font-bold text-th">Total</span> : TOTALS.has(c.key) ? (c.key === "qty" ? formatNumber(sum(c.key), 2) : formatCurrency(sum(c.key))) : ""}
                  </td>
                </Fragment>
              ))}
              {!readOnly && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
      {!readOnly && (
        <div className="flex items-center justify-between border-t border-border px-2 py-1.5">
          <Button variant="ghost" size="sm" onClick={addRow} className="text-primary hover:text-primary"><Plus /> Add Row</Button>
          <span className="text-xs text-fg-subtle">Selecting an item on the last row adds a new row automatically.</span>
        </div>
      )}
    </div>
  );
}
