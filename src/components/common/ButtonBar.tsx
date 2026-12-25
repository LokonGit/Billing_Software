import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * Bottom command bar of a data-entry window (Add / Save / Print / Exit …), like a desktop
 * accounting form. It sticks to the bottom of the window while the form scrolls.
 */
export function ButtonBar({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div data-button-bar className={cn("bar-tool sticky bottom-0 z-20 mt-2 md:bottom-[22px] flex flex-wrap items-center gap-1 border border-border-strong/70 px-2 py-1.5 print:hidden", className)}>
      {children}
      {right && <div className="ml-auto flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

/** Red, boxed "Final Amt" read-out shown in the bottom bar of bill and voucher windows. */
export function FinalAmount({ label = "Final Amt", value }: { label?: string; value: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-[12px] font-bold">{label}</span>
      <span className="min-w-[9.5rem] border border-border-strong bg-surface px-2 py-[1px] text-right text-[16px] font-bold tabular-nums text-linkred" data-testid="final-amount">
        {value}
      </span>
    </span>
  );
}
