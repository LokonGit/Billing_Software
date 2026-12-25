"use client";
import { useCallback, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import type { FieldConfig, FieldValue } from "@/types";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Checkbox, Switch } from "@/components/ui/Toggle";
import { Popover } from "@/components/ui/Popover";
import { useClickOutside } from "@/hooks/useClickOutside";
import { cn } from "@/utils/cn";

export interface DynamicFieldInputProps {
  field: FieldConfig;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
  options?: string[];
  invalid?: boolean;
  disabled?: boolean;
  /** Dense rendering for grid cells. */
  compact?: boolean;
  id?: string;
}

/** Renders the right input control for any configured field type. */
export function DynamicFieldInput({ field, value, onChange, options = [], invalid, disabled, compact, id }: DynamicFieldInputProps) {
  const cls = cn(compact && "h-8 rounded-sm px-2 text-[12px]");
  const str = value === null || value === undefined ? "" : String(value);

  switch (field.type) {
    case "number":
    case "decimal":
      return (
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step={field.type === "number" ? 1 : "any"}
          value={str}
          placeholder={field.placeholder ?? (compact ? "" : "0")}
          onChange={(e) => onChange(e.target.value)}
          invalid={invalid}
          disabled={disabled}
          className={cn(cls, "tabular-nums", compact && "text-right")}
        />
      );
    case "date":
      return <Input id={id} type="date" value={str} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled} className={cls} />;
    case "textarea":
      return compact ? (
        <Input id={id} value={str} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled} className={cls} placeholder={field.placeholder} />
      ) : (
        <Textarea id={id} value={str} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled} placeholder={field.placeholder} rows={2} />
      );
    case "dropdown":
      return (
        <Select id={id} value={str} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled} className={cls} placeholder={field.placeholder ?? "Select…"}>
          {options.map((o) => (
            <option key={o} value={o}>{field.optionsSource === "taxRates" ? `${o}%` : o}</option>
          ))}
          {str && !options.includes(str) && <option value={str}>{str}</option>}
        </Select>
      );
    case "multiselect":
      return <MultiSelect value={Array.isArray(value) ? value : []} options={options} onChange={onChange} invalid={invalid} disabled={disabled} compact={compact} placeholder={field.placeholder} />;
    case "radio":
      return (
        <div className={cn("flex flex-wrap gap-1.5", compact && "flex-nowrap")} role="radiogroup">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={str === o}
              disabled={disabled}
              onClick={() => onChange(o)}
              className={cn(
                "inline-flex items-center gap-2 rounded-sm border px-3 text-[12px] transition-colors",
                compact ? "h-8" : "h-9",
                str === o ? "border-primary bg-primary-soft font-medium text-primary" : "border-border-strong/80 text-fg-muted hover:text-fg",
              )}
            >
              <span className={cn("flex h-3.5 w-3.5 items-center justify-center rounded-full border", str === o ? "border-primary" : "border-border-strong")}>
                {str === o && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
              </span>
              {o}
            </button>
          ))}
        </div>
      );
    case "checkbox":
      if (field.options?.length) {
        const arr = Array.isArray(value) ? value : [];
        return (
          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1.5">
            {options.map((o) => (
              <Checkbox key={o} label={o} checked={arr.includes(o)} disabled={disabled} onChange={(c) => onChange(c ? [...arr, o] : arr.filter((x) => x !== o))} />
            ))}
          </div>
        );
      }
      return (
        <div className={compact ? "flex h-8 items-center justify-center" : "flex h-9 items-center"}>
          <Checkbox checked={Boolean(value)} onChange={onChange} disabled={disabled} label={compact ? undefined : field.placeholder || field.label} />
        </div>
      );
    case "boolean":
      return (
        <div className={cn("flex items-center gap-2", compact ? "h-8 justify-center" : "h-9")}>
          <Switch checked={Boolean(value)} onChange={onChange} disabled={disabled} size={compact ? "sm" : "md"} />
          {!compact && <span className="text-[12px] text-fg-muted">{value ? "Yes" : "No"}</span>}
        </div>
      );
    default:
      return <Input id={id} value={str} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled} placeholder={field.placeholder} className={cls} />;
  }
}

function MultiSelect({ value, options, onChange, invalid, disabled, compact, placeholder }: { value: string[]; options: string[]; onChange: (v: string[]) => void; invalid?: boolean; disabled?: boolean; compact?: boolean; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([anchor, panel], close, open);
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn("field-base flex h-auto items-center gap-1 text-left", compact ? "min-h-8 py-1" : "min-h-9 py-1.5", invalid && "field-error")}
      >
        <span className="flex flex-1 flex-wrap gap-1">
          {value.length === 0 && <span className="text-fg-subtle">{placeholder ?? "Select…"}</span>}
          {value.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded bg-primary-soft px-1.5 py-0.5 text-xs text-primary">
              {v}
              <X className="h-3 w-3 cursor-pointer" onClick={(e) => { e.stopPropagation(); toggle(v); }} />
            </span>
          ))}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-fg-subtle" />
      </button>
      <Popover anchorRef={anchor} open={open} minWidth={200} panelRef={panel}>
        <div className="max-h-60 overflow-y-auto p-1 scrollbar-thin">
          {options.length === 0 && <p className="px-3 py-2 text-[11px] text-fg-muted">No options configured</p>}
          {options.map((o) => (
            <button key={o} type="button" onClick={() => toggle(o)} className="flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-[12px] hover:bg-surface-sunken">
              {o}
              {value.includes(o) && <Check className="h-3.5 w-3.5 text-primary" />}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}
