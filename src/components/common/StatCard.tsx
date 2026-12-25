import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/utils/cn";

type Tone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<Tone, string> = {
  primary: "text-th", success: "text-[rgb(var(--dr))]", warning: "text-amber-700 dark:text-amber-400", danger: "text-[rgb(var(--cr))]", info: "text-th", neutral: "text-fg-muted",
};

export interface StatCardProps {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  trend?: number;
  hint?: ReactNode;
  className?: string;
}

/** Figure box: cream caption cell + bold value, like a row of the dashboard grid. */
export function StatCard({ label, value, icon, tone = "primary", trend, hint, className }: StatCardProps) {
  return (
    <div className={cn("card flex flex-col", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border bg-cream px-2 py-[2px]">
        <p className="truncate text-[11px] font-bold text-fg">{label}</p>
        {icon && <span className={cn("shrink-0 [&_svg]:h-3.5 [&_svg]:w-3.5", TONES[tone])}>{icon}</span>}
      </div>
      <p className="truncate px-2 pt-1 text-right text-[13px] font-bold leading-tight text-fg tabular-nums">{value}</p>
      {(trend !== undefined || hint) && (
        <div className="flex items-center justify-end gap-2 px-2 pb-1 text-[11px]">
          {hint && <span className="truncate text-fg-muted">{hint}</span>}
          {trend !== undefined && (
            <span className={cn("inline-flex items-center gap-0.5 font-bold", trend >= 0 ? "text-[rgb(var(--dr))]" : "text-[rgb(var(--cr))]")}>
              {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(trend).toFixed(1)}%
            </span>
          )}
        </div>
      )}
      {trend === undefined && !hint && <div className="pb-1" />}
    </div>
  );
}
