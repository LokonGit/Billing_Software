"use client";
import { useMemo, type ReactNode } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { DynamicRecord, FieldConfig, FieldValue } from "@/types";
import { buildSchema, coerceValues, defaultValues, resolveOptions, visibleFields } from "@/lib/dynamicFields";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { cn } from "@/utils/cn";
import { FieldWrapper } from "./FormField";
import { DynamicFieldInput } from "./DynamicFieldInput";

export interface DynamicFormProps {
  /** Form element id so submit buttons can live in a modal footer. */
  formId: string;
  fields: FieldConfig[];
  /** Section order; fields without a known section fall into the last one. */
  sections?: string[];
  initialValues?: DynamicRecord;
  onSubmit: (values: DynamicRecord) => void;
  /** Custom renderers for specific keys (e.g. a lookup instead of a plain input). */
  overrides?: Record<string, (props: { value: FieldValue; onChange: (v: FieldValue) => void; invalid: boolean }) => ReactNode>;
  columns?: 2 | 3;
}

/**
 * Renders a complete form from field configuration. Validation rules (required,
 * type, well-known formats) are compiled into a Zod schema and enforced via React Hook Form.
 */
export function DynamicForm({ formId, fields, sections, initialValues, onSubmit, overrides, columns = 2 }: DynamicFormProps) {
  const optionCtx = useFieldOptions();
  const visible = useMemo(() => visibleFields(fields), [fields]);
  const schema = useMemo(() => buildSchema(visible), [visible]);
  const defaults = useMemo(() => ({ ...defaultValues(fields), ...initialValues }), [fields, initialValues]);

  const { control, handleSubmit, formState } = useForm<DynamicRecord>({
    resolver: zodResolver(schema) as unknown as Resolver<DynamicRecord>,
    defaultValues: defaults,
    mode: "onTouched",
  });

  const grouped = useMemo(() => {
    const order = sections?.length ? sections : Array.from(new Set(visible.map((f) => f.section ?? "General")));
    const fallback = order[order.length - 1];
    const map = new Map<string, FieldConfig[]>(order.map((s) => [s, []]));
    for (const f of visible) {
      const key = f.section && map.has(f.section) ? f.section : fallback;
      map.get(key)!.push(f);
    }
    return [...map.entries()].filter(([, list]) => list.length > 0);
  }, [visible, sections]);

  const grid = columns === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2";

  return (
    <form id={formId} noValidate onSubmit={handleSubmit((values) => onSubmit(coerceValues(fields, values)))} className="space-y-6">
      {grouped.map(([section, list]) => (
        <fieldset key={section}>
          <legend className="mb-3 flex w-full items-center gap-3 text-[12px] font-bold text-th">
            {section}
            <span className="h-px flex-1 bg-border" />
          </legend>
          <div className={cn("grid grid-cols-1 gap-x-4 gap-y-4", grid)}>
            {list.map((field) => {
              const error = formState.errors[field.key]?.message as string | undefined;
              return (
                <Controller
                  key={field.id}
                  name={field.key}
                  control={control}
                  render={({ field: rhf }) => (
                    <FieldWrapper
                      label={field.label}
                      required={field.required}
                      error={error}
                      hint={field.helpText}
                      htmlFor={`${formId}-${field.key}`}
                      className={cn(field.wide || field.type === "textarea" ? "sm:col-span-full" : undefined)}
                    >
                      {overrides?.[field.key] ? (
                        overrides[field.key]({ value: rhf.value as FieldValue, onChange: rhf.onChange, invalid: Boolean(error) })
                      ) : (
                        <DynamicFieldInput
                          id={`${formId}-${field.key}`}
                          field={field}
                          value={rhf.value as FieldValue}
                          onChange={(v) => {
                            rhf.onChange(v);
                            rhf.onBlur();
                          }}
                          options={resolveOptions(field, optionCtx)}
                          invalid={Boolean(error)}
                        />
                      )}
                    </FieldWrapper>
                  )}
                />
              );
            })}
          </div>
        </fieldset>
      ))}
    </form>
  );
}
