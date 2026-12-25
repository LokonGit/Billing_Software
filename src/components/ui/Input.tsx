import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils/cn";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, leftIcon, rightSlot, className, ...rest }, ref) {
  if (!leftIcon && !rightSlot) {
    return <input ref={ref} className={cn("field-base", invalid && "field-error", className)} aria-invalid={invalid || undefined} {...rest} />;
  }
  return (
    <div className="relative">
      {leftIcon && <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg-subtle [&_svg]:h-3.5 [&_svg]:w-3.5">{leftIcon}</span>}
      <input
        ref={ref}
        className={cn("field-base", leftIcon && "pl-7", rightSlot && "pr-10", invalid && "field-error", className)}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      {rightSlot && <span className="absolute right-1 top-1/2 -translate-y-1/2">{rightSlot}</span>}
    </div>
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  options?: (string | { value: string; label: string })[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ invalid, options, placeholder, className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn("field-base appearance-none pr-6", invalid && "field-error", className)} aria-invalid={invalid || undefined} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
        {children}
      </select>
      <span className="pointer-events-none absolute inset-y-[2px] right-[2px] flex w-[18px] items-center justify-center border-l border-border bar-menu text-th">
        <ChevronDown className="h-3 w-3" strokeWidth={3} />
      </span>
    </div>
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cn("field-base h-auto py-1 leading-snug", invalid && "field-error", className)} {...rest} />;
});
