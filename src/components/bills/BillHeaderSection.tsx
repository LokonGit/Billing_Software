"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Settings2 } from "lucide-react";
import type { BillTypeMeta, DynamicRecord, FieldConfig, FieldValue, Party } from "@/types";
import { DynamicFieldInput } from "@/components/common/DynamicFieldInput";
import { FieldWrapper } from "@/components/common/FormField";
import { FIELD_MODULES } from "@/constants/fieldDefaults";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { resolveOptions, visibleFields } from "@/lib/dynamicFields";
import { cn } from "@/utils/cn";
import { PartySelector } from "./PartySelector";

/** Bill information block. Fields, labels, order and custom fields come from the bill-level field config. */
export function BillHeaderSection({ meta, fields, values, errors, onChange, onPartySelect, readOnly, hiddenKeys, title = "Bill Information" }: {
  meta: BillTypeMeta;
  fields: FieldConfig[];
  values: DynamicRecord;
  errors: Record<string, string>;
  onChange: (key: string, value: FieldValue) => void;
  onPartySelect: (p: Party) => void;
  readOnly?: boolean;
  /** Keys edited elsewhere on the screen (sales bills: the Bill / Transport / Receiver / Consignee panels). */
  hiddenKeys?: string[];
  title?: string;
}) {
  const optionCtx = useFieldOptions();
  const sections = FIELD_MODULES.find((m) => m.id === meta.headerModule)!.sections;
  const grouped = useMemo(() => {
    const list = visibleFields(fields).filter((f) => !hiddenKeys?.includes(f.key));
    return sections
      .map((s) => [s, list.filter((f) => (f.section && sections.includes(f.section) ? f.section : sections[sections.length - 1]) === s)] as const)
      .filter(([, l]) => l.length);
  }, [fields, sections, hiddenKeys]);

  if (!grouped.length) return null;

  return (
    <div className="card">
      <div className="panel-head justify-between">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="text-[12px] font-bold text-th">{title}</h3>
          <p className="hidden truncate text-[11px] font-normal opacity-80 md:block">Select a {meta.partyLabel.toLowerCase()} to auto-fill GSTIN, address and contact. Address edits apply to this bill only.</p>
        </div>
        <Link href={`/settings/fields?module=${meta.headerModule}`} className="hidden items-center gap-1 text-[11px] font-bold text-head-fg hover:underline sm:inline-flex">
          <Settings2 className="h-3 w-3" /> Customize
        </Link>
      </div>
      <div className="space-y-2 p-2">
        {grouped.map(([section, list]) => (
          <fieldset key={section}>
            <legend className="mb-1.5 flex w-full items-center gap-3 text-[12px] font-bold text-th">
              {section}
              <span className="h-px flex-1 bg-border" />
            </legend>
            <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((f) => (
                <FieldWrapper
                  key={f.id}
                  label={f.key === "partyName" ? f.label || meta.partyLabel : f.label}
                  required={f.required}
                  error={errors[f.key]}
                  hint={f.helpText}
                  className={cn(f.key === "partyName" && "sm:col-span-2", (f.wide || f.type === "textarea") && "sm:col-span-2")}
                >
                  {f.key === "partyName" ? (
                    <PartySelector value={String(values.partyName ?? "")} role={meta.partyRole} onSelect={onPartySelect} invalid={Boolean(errors.partyName)} disabled={readOnly} />
                  ) : (
                    <DynamicFieldInput id={`bill-${f.key}`} field={f} value={values[f.key]} options={resolveOptions(f, optionCtx)} onChange={(v) => onChange(f.key, v)} invalid={Boolean(errors[f.key])} disabled={readOnly} />
                  )}
                </FieldWrapper>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
