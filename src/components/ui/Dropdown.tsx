"use client";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useClickOutside } from "@/hooks/useClickOutside";
import { cn } from "@/utils/cn";

export interface DropdownItem {
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
}

/** Anchored action menu (e.g. row actions, "more" buttons). */
export function Dropdown({ trigger, items, align = "right", className, header }: { trigger: (open: boolean) => ReactNode; items: DropdownItem[]; align?: "left" | "right"; className?: string; header?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);
  return (
    <div className="relative inline-block" ref={ref}>
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {open && (
        <div className={cn("absolute z-40 mt-0.5 min-w-[11rem] border border-border-strong bg-surface py-0.5 shadow-pop", align === "right" ? "right-0" : "left-0", className)}>
          {header}
          {items.map((item, i) =>
            item.divider ? (
              <div key={i} className="my-1 h-px bg-border" />
            ) : (
              <button
                key={i}
                disabled={item.disabled}
                onClick={() => {
                  close();
                  item.onClick?.();
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-2.5 py-[3px] text-left text-[12px] disabled:opacity-40 [&_svg]:h-3.5 [&_svg]:w-3.5",
                  item.danger ? "text-red-700 hover:bg-red-600 hover:text-white dark:text-red-400" : "text-fg hover:bg-[rgb(var(--head))] hover:text-head-fg",
                )}
              >
                {item.icon && <span className="opacity-70">{item.icon}</span>}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
