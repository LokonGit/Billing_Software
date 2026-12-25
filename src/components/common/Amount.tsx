import { formatDrCr } from "@/lib/ledger";
import { formatNumber } from "@/utils/format";
import { cn } from "@/utils/cn";

/** Plain amount with Indian digit grouping and 2 decimals (accounting style). */
export function Amt({ value, className, blankZero }: { value: number; className?: string; blankZero?: boolean }) {
  if (blankZero && Math.abs(value) < 0.005) return <span className={cn("tabular-nums text-fg-subtle", className)}>—</span>;
  return <span className={cn("tabular-nums", value < -0.004 && "text-red-700 dark:text-red-400", className)}>{formatNumber(value, 2)}</span>;
}

/** Balance with a Dr / Cr suffix (positive = Dr). */
export function DrCr({ value, className, colored = false }: { value: number; className?: string; colored?: boolean }) {
  const { amount, side } = formatDrCr(value);
  if (!side) return <span className={cn("tabular-nums text-fg-subtle", className)}>0.00</span>;
  return (
    <span className={cn("whitespace-nowrap tabular-nums", colored && (side === "Dr" ? "dr" : "cr"), className)}>
      {formatNumber(amount, 2)} <span className="text-[11px] font-medium text-fg-muted">{side}</span>
    </span>
  );
}
