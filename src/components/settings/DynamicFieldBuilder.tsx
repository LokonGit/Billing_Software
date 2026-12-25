"use client";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, X } from "lucide-react";
import type { FieldConfig, FieldModuleMeta, FieldType, FieldValue } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CustomModal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Toggle";
import { DynamicFieldInput } from "@/components/common/DynamicFieldInput";
import { FieldWrapper, FormInput, FormSelect } from "@/components/common/FormField";
import { FIELD_TYPE_LABELS, OPTION_FIELD_TYPES } from "@/constants/fieldDefaults";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { emptyValueFor, resolveOptions } from "@/lib/dynamicFields";
import { toFieldKey, uid } from "@/utils/id";

const TYPES = Object.keys(FIELD_TYPE_LABELS) as FieldType[];

/**
 * Create or edit a single dynamic field: label, key, type, options, default value,
 * placeholder, validation and visibility – with a live preview of the resulting control.
 */
export function DynamicFieldBuilder({ open, onClose, module, field, existingKeys, onSave }: {
  open: boolean;
  onClose: () => void;
  module: FieldModuleMeta;
  field?: FieldConfig | null;
  existingKeys: string[];
  onSave: (field: Omit<FieldConfig, "order">) => void;
}) {
  const isSystem = Boolean(field?.system);
  const schema = useMemo(
    () =>
      z
        .object({
          label: z.string().trim().min(1, "Label is required").max(40, "Keep labels under 40 characters"),
          key: z
            .string()
            .trim()
            .min(1, "Key is required")
            .regex(/^[a-zA-Z][a-zA-Z0-9]*$/, "Letters and numbers only, starting with a letter")
            .refine((k) => isSystem || !existingKeys.filter((x) => x !== field?.key).includes(k), "This key is already used in this module"),
          type: z.enum(TYPES as [FieldType, ...FieldType[]]),
          section: z.string().optional(),
          placeholder: z.string().optional(),
          helpText: z.string().optional(),
          required: z.boolean(),
          visible: z.boolean(),
          showInTable: z.boolean(),
          wide: z.boolean(),
          options: z.array(z.string()),
          defaultValue: z.any(),
        })
        .superRefine((v, ctx) => {
          if (OPTION_FIELD_TYPES.includes(v.type) && v.type !== "checkbox" && v.options.length === 0 && !field?.optionsSource) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["options"], message: "Add at least one option" });
        }),
    [existingKeys, field, isSystem],
  );
  type Values = z.infer<typeof schema>;

  const { register, control, handleSubmit, reset, watch, setValue, formState } = useForm<Values>({ resolver: zodResolver(schema) });
  const [keyTouched, setKeyTouched] = useState(false);
  const [optionDraft, setOptionDraft] = useState("");
  const optionCtx = useFieldOptions();

  useEffect(() => {
    if (!open) return;
    setKeyTouched(Boolean(field));
    setOptionDraft("");
    reset({
      label: field?.label ?? "",
      key: field?.key ?? "",
      type: field?.type ?? "text",
      section: field?.section ?? module.sections[module.sections.length - 1],
      placeholder: field?.placeholder ?? "",
      helpText: field?.helpText ?? "",
      required: field?.required ?? false,
      visible: field?.visible ?? true,
      showInTable: field?.showInTable ?? false,
      wide: field?.wide ?? false,
      options: field?.options ?? [],
      defaultValue: field?.defaultValue ?? "",
    });
  }, [open, field, module, reset]);

  const v = watch();
  const label = v.label ?? "";
  useEffect(() => {
    if (!keyTouched && !field) setValue("key", toFieldKey(label));
  }, [label, keyTouched, field, setValue]);

  const needsOptions = OPTION_FIELD_TYPES.includes(v.type ?? "text");
  const preview: FieldConfig = {
    id: "preview", key: v.key || "preview", label: v.label || "Field label", type: v.type ?? "text", required: v.required, visible: true, order: 0,
    placeholder: v.placeholder, options: v.options, optionsSource: field?.optionsSource, helpText: v.helpText,
  };
  const previewOptions = resolveOptions(preview, optionCtx);

  const addOption = () => {
    const parts = optionDraft.split(",").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setValue("options", Array.from(new Set([...(v.options ?? []), ...parts])), { shouldValidate: true });
    setOptionDraft("");
  };

  const submit = (values: Values) => {
    const defaultValue = values.defaultValue === "" || values.defaultValue === undefined ? undefined : (values.defaultValue as FieldValue);
    onSave({
      ...(field ?? {}),
      id: field?.id ?? `${module.id}.${values.key}.${uid()}`,
      label: values.label.trim(),
      key: values.key,
      type: values.type,
      section: module.tabular ? "Columns" : values.section,
      placeholder: values.placeholder || undefined,
      helpText: values.helpText || undefined,
      required: values.required,
      visible: values.visible,
      showInTable: values.showInTable,
      wide: values.wide,
      options: needsOptions ? values.options : undefined,
      defaultValue,
      system: field?.system ?? false,
    });
  };
  const e = formState.errors;

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      size="xl"
      title={field ? `Edit Field – ${field.label}` : `Add Field to ${module.label}`}
      description={isSystem ? "Built-in field: label, placeholder, default, required and visibility can be changed." : "Custom field: it appears automatically in the related forms and tables."}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="field-builder">{field ? "Save Field" : "Add Field"}</Button></>}
    >
      <form id="field-builder" onSubmit={handleSubmit(submit)} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_17rem]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput label="Field Label" required {...register("label")} error={e.label?.message} placeholder="e.g. Brand Name" autoFocus />
            <FormInput label="Field Key" required {...register("key", { onChange: () => setKeyTouched(true) })} error={e.key?.message} disabled={isSystem} hint="Used to store the value – auto-generated" className="font-mono" />
            <FormSelect label="Field Type" required {...register("type")} disabled={isSystem} options={TYPES.map((t) => ({ value: t, label: FIELD_TYPE_LABELS[t] }))} hint={isSystem ? "Type of built-in fields is fixed" : undefined} />
            {!module.tabular && <FormSelect label="Section" {...register("section")} options={module.sections} />}
            <FormInput label="Placeholder" {...register("placeholder")} placeholder="Hint shown inside the input" />
            <FormInput label="Help Text" {...register("helpText")} placeholder="Shown under the field" />
          </div>

          {needsOptions && (
            <FieldWrapper label="Options" required={v.type !== "checkbox"} error={e.options?.message as string | undefined} hint={field?.optionsSource ? `Options come from the ${field.optionsSource} master.` : v.type === "checkbox" ? "Leave empty for a single Yes/No checkbox." : "Type and press Enter. Separate several with commas."}>
              {!field?.optionsSource && (
                <div className="flex gap-2">
                  <Input value={optionDraft} onChange={(ev) => setOptionDraft(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); addOption(); } }} placeholder="Add option…" />
                  <Button variant="secondary" onClick={addOption}><Plus /> Add</Button>
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(field?.optionsSource ? previewOptions : v.options ?? []).map((o) => (
                  <Badge key={o} tone="primary">
                    {o}
                    {!field?.optionsSource && (
                      <button type="button" onClick={() => setValue("options", (v.options ?? []).filter((x) => x !== o), { shouldValidate: true })} aria-label={`Remove ${o}`}><X className="h-3 w-3" /></button>
                    )}
                  </Badge>
                ))}
              </div>
            </FieldWrapper>
          )}

          <Controller
            control={control}
            name="defaultValue"
            render={({ field: rhf }) => (
              <FieldWrapper label="Default Value" hint="Pre-filled for new records">
                <DynamicFieldInput field={{ ...preview, required: false, placeholder: "No default" }} value={(rhf.value as FieldValue) ?? emptyValueFor(preview)} onChange={rhf.onChange} options={previewOptions} />
              </FieldWrapper>
            )}
          />

          <div className="grid grid-cols-1 gap-4 rounded-sm border border-border bg-surface-muted p-4 sm:grid-cols-2">
            <Controller control={control} name="required" render={({ field: f }) => <Switch checked={Boolean(f.value)} onChange={f.onChange} disabled={field?.locked || field?.computed} label="Mandatory" description="Must be filled before saving" />} />
            <Controller control={control} name="visible" render={({ field: f }) => <Switch checked={Boolean(f.value)} onChange={f.onChange} disabled={field?.locked} label="Visible" description="Hidden fields keep their data" />} />
            {(module.id === "item" || module.id === "party") && (
              <Controller control={control} name="showInTable" render={({ field: f }) => <Switch checked={Boolean(f.value)} onChange={f.onChange} label="Show in listing" description="Adds a column to the master table" />} />
            )}
            {!module.tabular && <Controller control={control} name="wide" render={({ field: f }) => <Switch checked={Boolean(f.value)} onChange={f.onChange} label="Full width" description="Spans the whole form row" />} />}
          </div>
        </div>

        <aside className="space-y-3">
          <p className="text-[12px] font-bold text-th">Live Preview</p>
          <div className="rounded-sm border border-dashed border-border-strong bg-surface-muted p-4">
            <FieldWrapper label={preview.label} required={preview.required} hint={preview.helpText}>
              <DynamicFieldInput field={preview} value={(v.defaultValue as FieldValue) || emptyValueFor(preview)} onChange={() => undefined} options={previewOptions} compact={module.tabular} />
            </FieldWrapper>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between"><dt className="text-fg-muted">Module</dt><dd className="font-medium">{module.label}</dd></div>
            <div className="flex justify-between"><dt className="text-fg-muted">Stored as</dt><dd className="font-mono">{v.key || "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-fg-muted">Kind</dt><dd>{isSystem ? "Built-in" : "Custom"}</dd></div>
          </dl>
        </aside>
      </form>
    </CustomModal>
  );
}
