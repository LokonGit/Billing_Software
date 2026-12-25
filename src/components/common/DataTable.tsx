"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/utils/cn";
import { EmptyState } from "./EmptyState";
import { TableSkeleton } from "./LoadingSkeleton";
import { Pagination } from "./Pagination";

export interface Column<T> {
  key: string;
  header: ReactNode;
  render?: (row: T, index: number) => ReactNode;
  /** Enables sorting; return the comparable value. */
  sortValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  className?: string;
  headerClassName?: string;
  /** Total row cell. */
  footer?: ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  pageSize?: number;
  paginate?: boolean;
  initialSort?: { key: string; dir: "asc" | "desc" };
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  className?: string;
  showFooter?: boolean;
}

/** Generic sortable, paginated table used by every listing in BillBook. */
export function DataTable<T>({
  columns, data, rowKey, loading, empty, pageSize: initialPageSize = 10, paginate = true, initialSort, onRowClick, rowClassName, className, showFooter,
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return data;
    const get = col.sortValue;
    return [...data].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true });
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [data, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  const visible = paginate ? sorted.slice((page - 1) * pageSize, page * pageSize) : sorted;
  const align = (a?: string) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");

  const toggleSort = (key: string) =>
    setSort((s) => (s?.key === key ? (s.dir === "asc" ? { key, dir: "desc" } : undefined) : { key, dir: "asc" }));

  return (
    <div className={className}>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full border-collapse bg-surface text-[12px]">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={cn("th whitespace-nowrap", align(c.align), c.headerClassName)}>
                  {c.sortValue ? (
                    <button onClick={() => toggleSort(c.key)} className={cn("inline-flex items-center gap-1 hover:underline", c.align === "right" && "flex-row-reverse")}>
                      {c.header}
                      {sort?.key === c.key ? (sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {!loading && visible.length > 0 && (
            <tbody>
              {visible.map((row, i) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn("hover:bg-primary-soft/70", onRowClick && "cursor-pointer", rowClassName?.(row))}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cn("td whitespace-nowrap text-fg", align(c.align), c.align === "right" && "tabular-nums", c.className)}>
                      {c.render ? c.render(row, i) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
          {showFooter && !loading && visible.length > 0 && (
            <tfoot className="bg-surface-muted font-bold">
              <tr>
                {columns.map((c) => (
                  <td key={c.key} className={cn("td whitespace-nowrap border-t-2 border-t-border-strong", align(c.align), "tabular-nums")}>{c.footer}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {loading && <TableSkeleton cols={Math.min(columns.length, 6)} />}
      {!loading && visible.length === 0 && (empty ?? <EmptyState title="No records found" description="Try adjusting your search or filters." />)}
      {paginate && !loading && sorted.length > 0 && (
        <Pagination page={page} pageSize={pageSize} total={sorted.length} onPage={setPage} onPageSize={(s) => { setPageSize(s); setPage(1); }} />
      )}
    </div>
  );
}
