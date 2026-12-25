import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/**
 * Desk buttons: "primary" is the yellow default button (like the highlighted Add button),
 * "secondary"/"outline" are bevelled light-blue buttons with navy bold captions.
 */
const VARIANTS: Record<Variant, string> = {
  primary: "btn-default",
  secondary: "btn-desk",
  outline: "btn-desk",
  ghost: "border border-transparent text-th hover:border-border-strong hover:bg-primary-soft",
  danger: "border border-red-800 bg-gradient-to-b from-red-500 to-red-700 text-white hover:brightness-105",
};

const SIZES: Record<Size, string> = {
  sm: "h-[22px] px-2 text-[11px] gap-1",
  md: "h-[26px] px-3 text-[12px] gap-1.5",
  lg: "h-[32px] px-5 text-[12px] gap-2",
  icon: "h-[26px] w-[26px]",
  "icon-sm": "h-[22px] w-[22px]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded font-bold transition-[filter,border-color]",
        "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-dotted focus-visible:outline-fg",
        "disabled:pointer-events-none disabled:opacity-50 disabled:grayscale [&_svg]:h-3.5 [&_svg]:w-3.5",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="animate-spin" />}
      {children}
    </button>
  );
});
