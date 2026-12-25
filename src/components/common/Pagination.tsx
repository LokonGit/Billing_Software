"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZES } from "@/constants/options";
import { cn } from "@/utils/cn";

export function Pagination({ page, pageSize, total, onPage, onPageSize }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; onPageSize?: (s: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const btn = "inline-flex h-[22px] min-w-[22px] items-center justify-center rounded px-1.5 text-[11px] font-bold disabled:opacity-40";
  return (
    <div className="no-print bar-status flex flex-col gap-2 border-t border-border-strong/60 px-2 py-1 text-[11px] text-fg sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span>
          Showing <span className="font-medium text-fg tabular-nums">{start}–{end}</span> of <span className="font-medium text-fg tabular-nums">{total}</span>
        </span>
        {onPageSize && (
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="field-base h-[22px] w-auto px-1 text-[11px]" aria-label="Rows per page">
            {Array.from(new Set([pageSize, ...PAGE_SIZES])).sort((a, b) => a - b).map((s) => <option key={s} value={s}>{s} / page</option>)}
          </select>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button className={cn(btn, "btn-desk")} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="px-1">…</span>
          ) : (
            <button key={n} onClick={() => onPage(n)} className={cn(btn, n === page ? "btn-default" : "btn-desk")}>
              {n}
            </button>
          ),
        )}
        <button className={cn(btn, "btn-desk")} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
