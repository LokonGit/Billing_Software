"use client";
import { forwardRef, useMemo } from "react";
import { ACCOUNT_GROUPS } from "@/constants/accounts";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance, type AccountInfo } from "@/lib/ledger";
import { formatDrCr } from "@/lib/ledger";
import { formatNumber } from "@/utils/format";
import { cn } from "@/utils/cn";

/** Cash-in-hand and active bank accounts, with current balances. */
export const MoneyAccountSelect = forwardRef<HTMLSelectElement, { value: string; onChange: (id: string) => void; exclude?: string; invalid?: boolean; disabled?: boolean; className?: string; id?: string; asOf?: string }>(
  function MoneyAccountSelect({ value, onChange, exclude, invalid, disabled, className, id, asOf }, ref) {
    const books = useBooks();
    const options = useMemo(
      () =>
        [...books.accounts.values()]
          .filter((a) => (a.kind === "cash" || a.kind === "bank") && a.id !== exclude && (a.status !== "Inactive" || a.id === value))
          .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "cash" ? -1 : 1))
          .map((a) => ({ a, bal: accountBalance(books, a.id, undefined, asOf).closing })),
      [books, exclude, value, asOf],
    );
    return (
      <select ref={ref} id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={cn("field-base", invalid && "field-error", className)}>
        <option value="">Select cash / bank…</option>
        {options.map(({ a, bal }) => {
          const d = formatDrCr(bal);
          return (
            <option key={a.id} value={a.id}>
              {a.name} — Bal {formatNumber(d.amount, 2)} {d.side}
            </option>
          );
        })}
      </select>
    );
  },
);

/** Any ledger, grouped by account group. `filter` limits the choice (e.g. no parties). */
export function LedgerSelect({ value, onChange, filter, invalid, disabled, className, placeholder = "Select ledger…", id }: { value: string; onChange: (id: string) => void; filter?: (a: AccountInfo) => boolean; invalid?: boolean; disabled?: boolean; className?: string; placeholder?: string; id?: string }) {
  const books = useBooks();
  const groups = useMemo(() => {
    const all = [...books.accounts.values()].filter((a) => (a.status !== "Inactive" || a.id === value) && (!filter || filter(a)));
    return ACCOUNT_GROUPS.map((g) => ({ g, items: all.filter((a) => a.group === g.id).sort((x, y) => x.name.localeCompare(y.name)) })).filter((x) => x.items.length);
  }, [books, filter, value]);
  return (
    <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={cn("field-base", invalid && "field-error", className)}>
      <option value="">{placeholder}</option>
      {groups.map(({ g, items }) => (
        <optgroup key={g.id} label={g.name}>
          {items.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
