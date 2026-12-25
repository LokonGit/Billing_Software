"use client";
import { useMemo, type ReactNode } from "react";
import type { DynamicRecord, FieldConfig } from "@/types";
import { displayValue, visibleFields } from "@/lib/dynamicFields";
import { DataTable, type Column, type DataTableProps } from "./DataTable";

export interface DynamicTableProps<T extends DynamicRecord & { id: string }> extends Omit<DataTableProps<T>, "columns" | "rowKey"> {
  fields: FieldConfig[];
  /** Custom cell renderers by field key. */
  renderers?: Record<string, (row: T) => ReactNode>;
  /** Right-aligned keys (amounts). */
  numericKeys?: string[];
  /** Columns appended after the configured ones (computed values, actions). */
  extraColumns?: Column<T>[];
  /** Columns inserted at a given configured key position. */
  insertAfter?: Record<string, Column<T>[]>;
}

/** A DataTable whose columns come from the module's field configuration (`showInTable`). */
export function DynamicTable<T extends DynamicRecord & { id: string }>({ fields, renderers, numericKeys = [], extraColumns = [], insertAfter = {}, ...rest }: DynamicTableProps<T>) {
  const columns = useMemo<Column<T>[]>(() => {
    const cols: Column<T>[] = [];
    for (const f of visibleFields(fields).filter((x) => x.showInTable)) {
      const numeric = numericKeys.includes(f.key) || f.type === "number" || f.type === "decimal";
      cols.push({
        key: f.key,
        header: f.label,
        align: numeric ? "right" : "left",
        sortValue: (row) => {
          const v = row[f.key];
          return typeof v === "number" ? v : Array.isArray(v) ? v.join(",") : String(v ?? "");
        },
        render: renderers?.[f.key] ?? ((row) => <span className={numeric ? "" : "text-fg-muted"}>{displayValue(f, row[f.key])}</span>),
      });
      if (insertAfter[f.key]) cols.push(...insertAfter[f.key]);
    }
    return [...cols, ...extraColumns];
  }, [fields, renderers, numericKeys, extraColumns, insertAfter]);

  return <DataTable columns={columns} rowKey={(r) => r.id} {...rest} />;
}
