import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { cn } from "@/utils/cn";

export function FieldWrapper({ label, required, error, hint, children, className, htmlFor }: { label?: ReactNode; required?: boolean; error?: string; hint?: ReactNode; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-[rgb(var(--cr))]">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-0.5 text-[11px] font-bold text-[rgb(var(--cr))]">{error}</p> : hint ? <p className="mt-0.5 text-[11px] text-fg-subtle">{hint}</p> : null}
    </div>
  );
}

type Common = { label?: ReactNode; error?: string; hint?: ReactNode; required?: boolean; wrapperClassName?: string };

export const FormInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common & { leftIcon?: ReactNode; rightSlot?: ReactNode }>(function FormInput(
  { label, error, hint, required, wrapperClassName, id, name, ...rest },
  ref,
) {
  const fid = id ?? name;
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint} className={wrapperClassName} htmlFor={fid}>
      <Input ref={ref} id={fid} name={name} invalid={Boolean(error)} {...rest} />
    </FieldWrapper>
  );
});

export const FormSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common & { options: (string | { value: string; label: string })[]; placeholder?: string }>(function FormSelect(
  { label, error, hint, required, wrapperClassName, id, name, options, placeholder, ...rest },
  ref,
) {
  const fid = id ?? name;
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint} className={wrapperClassName} htmlFor={fid}>
      <Select ref={ref} id={fid} name={name} invalid={Boolean(error)} options={options} placeholder={placeholder} {...rest} />
    </FieldWrapper>
  );
});

export const FormTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(function FormTextarea(
  { label, error, hint, required, wrapperClassName, id, name, className, ...rest },
  ref,
) {
  const fid = id ?? name;
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint} className={wrapperClassName} htmlFor={fid}>
      <Textarea ref={ref} id={fid} name={name} invalid={Boolean(error)} className={cn(className)} {...rest} />
    </FieldWrapper>
  );
});
