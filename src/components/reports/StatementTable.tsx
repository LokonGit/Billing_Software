"use client";
import Link from "next/link";
import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { StatementLine } from "@/lib/statements";
import { Amt } from "@/components/common/Amount";
import { cn } from "@/utils/cn";

/** A top-level row of a horizontal statement (group or ledger) with optional breakdown. */
export interface TBlock {
  key: string;
  label: string;
  amount: number;
  href?: string;
  lines?: StatementLine[];
  emphasis?: boolean;
}

export const lineToBlock = (l: StatementLine): TBlock => ({ key: l.key, label: l.label, amount: l.amount, href: l.href, lines: l.detail, emphasis: l.emphasis });

function Label({ text, href }: { text: string; href?: string }) {
  return href && href !== "#" ? <Link href={href} className="hover:text-primary hover:underline">{text}</Link> : <>{text}</>;
}

/**
 * One side of a conventional (horizontal) statement: particulars with an inner column for
 * breakdowns and an outer column for group totals. Groups expand to their ledgers; every
 * ledger drills down to its account statement.
 */
export function TSide({ title, blocks, total, detailed, totalLabel = "Total" }: { title: string; blocks: TBlock[]; total: number; detailed: boolean; totalLabel?: string }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <div className="flex min-w-0 flex-col">
      <table className="table-grid">
        <thead>
          <tr>
            <th>{title}</th>
            <th className="w-32 text-right" aria-label="Breakdown"></th>
            <th className="w-36 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {blocks.length === 0 && <tr><td colSpan={3} className="py-4 text-center text-fg-subtle">—</td></tr>}
          {blocks.map((b) => {
            const has = !!b.lines?.length;
            const expanded = has && (detailed || open.has(b.key));
            return (
              <Fragment key={b.key}>
                <tr className={cn(b.emphasis && "bg-surface-muted/60")}>
                  <td className={cn("font-medium", b.emphasis && "font-bold")}>
                    <span className="flex items-center gap-1">
                      {has ? (
                        <button type="button" onClick={() => toggle(b.key)} className="no-print -ml-1 rounded p-0.5 text-fg-subtle hover:bg-surface-muted hover:text-fg" aria-label={expanded ? "Collapse" : "Expand"}>
                          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                      ) : <span className="no-print inline-block w-[18px]" />}
                      <Label text={b.label} href={b.href} />
                    </span>
                  </td>
                  <td></td>
                  <td className={cn("amt font-medium", b.emphasis && "font-bold")}><Amt value={b.amount} /></td>
                </tr>
                {expanded && b.lines!.map((l) => (
                  <tr key={`${b.key}:${l.key}`} className="text-fg-muted">
                    <td className="pl-9 text-[12px] italic"><Label text={l.label} href={l.href} /></td>
                    <td className="amt text-[12px]"><Amt value={l.amount} /></td>
                    <td></td>
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <table className="table-grid mt-auto">
        <tfoot>
          <tr>
            <td>{totalLabel}</td>
            <td className="w-32"></td>
            <td className="amt w-36"><Amt value={total} /></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Two sides of a statement placed side by side (stacked on small screens). */
export function TForm({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0 print:grid-cols-2 print:divide-x print:divide-y-0">
      {left}
      {right}
    </div>
  );
}
