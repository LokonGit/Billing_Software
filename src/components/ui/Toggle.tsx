import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/utils/cn";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: ReactNode;
  description?: ReactNode;
  size?: "sm" | "md";
  id?: string;
}

/** On/off setting, drawn as a classic desktop checkbox. Keeps the switch semantics for assistive tech. */
export function Switch({ checked, onChange, disabled, label, description, size = "md", id }: SwitchProps) {
  const box = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex shrink-0 items-center justify-center border border-border-strong bg-surface text-th focus-visible:outline focus-visible:outline-1 focus-visible:outline-dotted focus-visible:outline-fg disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-[13px] w-[13px]" : "h-[14px] w-[14px]",
        checked && "border-[rgb(var(--primary))] bg-primary-soft",
      )}
    >
      {checked && <Check className="h-3 w-3" strokeWidth={3.5} />}
    </button>
  );
  if (!label) return box;
  return (
    <label className={cn("flex items-start gap-2", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <span className="pt-[2px]">{box}</span>
      <span>
        <span className="block text-[12px] font-bold text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] text-fg-muted">{description}</span>}
      </span>
    </label>
  );
}

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  indeterminate?: boolean;
}

export function Checkbox({ checked, onChange, label, disabled, indeterminate }: CheckboxProps) {
  return (
    <label className={cn("inline-flex items-center gap-1.5 text-[12px] text-fg", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
      <button
        type="button"
        role="checkbox"
        aria-checked={indeterminate ? "mixed" : checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "flex h-[14px] w-[14px] shrink-0 items-center justify-center border focus-visible:outline focus-visible:outline-1 focus-visible:outline-dotted focus-visible:outline-fg",
          checked || indeterminate ? "border-[rgb(var(--primary))] bg-primary-soft text-th" : "border-border-strong bg-surface",
        )}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={3.5} />}
        {!checked && indeterminate && <span className="h-0.5 w-2 bg-current" />}
      </button>
      {label}
    </label>
  );
}
