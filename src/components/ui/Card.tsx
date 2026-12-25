import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card", className)} {...rest} />;
}

/** Navy title bar (green for the dashboard) like the classic "Favourite Modules" headers. */
export function CardHeader({ title, description, actions, className, icon, tone = "navy" }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string; icon?: ReactNode; tone?: "navy" | "green" | "plain" }) {
  if (tone === "plain") {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-2 py-1", className)}>
        <div className="min-w-0">
          <h3 className="text-[12px] font-bold text-th">{title}</h3>
          {description && <p className="text-[11px] text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
      </div>
    );
  }
  return (
    <div className={className}>
      <div className={cn("panel-head", tone === "green" && "panel-head-green")}>
        {icon && <span className="flex shrink-0 items-center [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>}
        <h3 className="min-w-0 flex-1 truncate text-[12px] font-bold">{title}</h3>
        {actions && <div className="flex shrink-0 items-center gap-1 [&_.btn-desk]:h-[18px] [&_.btn-desk]:text-[11px]">{actions}</div>}
      </div>
      {description && <p className="border-b border-border bg-surface-muted px-2 py-0.5 text-[11px] text-fg-muted">{description}</p>}
    </div>
  );
}

export function CardBody({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-3", className)} {...rest} />;
}
