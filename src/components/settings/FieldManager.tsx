"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, GripVertical, Lock, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { FieldConfig, FieldModule } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Toggle";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { DynamicForm } from "@/components/common/DynamicForm";
import { FIELD_MODULES, FIELD_TYPE_LABELS } from "@/constants/fieldDefaults";
import { useToast } from "@/context/ToastContext";
import { sortFields, visibleFields } from "@/lib/dynamicFields";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { cn } from "@/utils/cn";
import { DynamicFieldBuilder } from "./DynamicFieldBuilder";

const WHERE: Record<FieldModule, string> = {
  item: "Item Master form & listing",
  party: "Party Master form & listing",
  salesBill: "Sales Bill & Sales Return header",
  purchaseBill: "Purchase Bill & Purchase Return header",
  salesItems: "Sales item grid columns",
  purchaseItems: "Purchase item grid columns",
};

/** Centralised Dynamic Field Management: add, edit, hide, require, reorder and remove fields per module. */
export function FieldManager() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const moduleParam = params.get("module") as FieldModule | null;
  const active = FIELD_MODULES.find((m) => m.id === moduleParam) ?? FIELD_MODULES[0];
  const config = useFieldStore((s) => s.config);
  const { addField, updateField, removeField, moveField, reorder, resetModule } = useFieldStore();
  const fields = useMemo(() => sortFields(config[active.id]), [config, active.id]);
  const [builder, setBuilder] = useState<{ open: boolean; field?: FieldConfig | null }>({ open: false });
  const [deleting, setDeleting] = useState<FieldConfig | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const isMaster = active.id === "item" || active.id === "party";

  const selectModule = (id: FieldModule) => router.replace(`/settings/fields?module=${id}`, { scroll: false });

  const onDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = fields.map((f) => f.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    reorder(active.id, ids);
    setDragId(null);
  };

  const stats = { total: fields.length, visible: fields.filter((f) => f.visible).length, custom: fields.filter((f) => !f.system).length, required: fields.filter((f) => f.required && f.visible).length };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
        {FIELD_MODULES.map((m) => {
          const list = config[m.id];
          return (
            <button key={m.id} onClick={() => selectModule(m.id)} className={cn("rounded-sm border p-3 text-left transition-all", active.id === m.id ? "border-primary bg-primary-soft/50 ring-1 ring-primary/30" : "border-border bg-surface hover:border-border-strong")}>
              <span className={cn("block text-[12px] font-bold", active.id === m.id ? "text-primary" : "text-fg")}>{m.label}</span>
              <span className="mt-0.5 block text-xs text-fg-subtle">{list.filter((f) => f.visible).length} visible · {list.filter((f) => !f.system).length} custom</span>
            </button>
          );
        })}
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-[13px] font-bold">{active.label} Fields</h3>
            <p className="text-[11px] text-fg-muted">Changes apply instantly to: {WHERE[active.id]}. Drag rows or use arrows to reorder.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setConfirmReset(true)}><RotateCcw /> Reset</Button>
            <Button variant="secondary" onClick={() => setPreviewOpen(true)}><Eye /> Preview</Button>
            <Button onClick={() => setBuilder({ open: true, field: null })}><Plus /> Add Field</Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-border bg-surface-muted px-5 py-2.5 text-[11px] text-fg-muted">
          <span><b className="text-fg">{stats.total}</b> fields</span>
          <span><b className="text-fg">{stats.visible}</b> visible</span>
          <span><b className="text-fg">{stats.required}</b> mandatory</span>
          <span><b className="text-fg">{stats.custom}</b> custom</span>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-[12px]">
            <thead className="border-b border-border">
              <tr>
                <th className="th w-20">Order</th>
                <th className="th">Field</th>
                <th className="th">Type</th>
                {!active.tabular && <th className="th">Section</th>}
                <th className="th">Default</th>
                <th className="th text-center">Mandatory</th>
                <th className="th text-center">Visible</th>
                {isMaster && <th className="th text-center">In Listing</th>}
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {fields.map((f, i) => (
                <tr
                  key={f.id}
                  draggable
                  onDragStart={() => setDragId(f.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDrop(f.id)}
                  onDragEnd={() => setDragId(null)}
                  className={cn("transition-colors hover:bg-surface-muted", !f.visible && "opacity-55", dragId === f.id && "bg-primary-soft/40")}
                >
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1">
                      <GripVertical className="h-4 w-4 cursor-grab text-fg-subtle" />
                      <span className="w-5 text-center text-xs tabular-nums text-fg-subtle">{i + 1}</span>
                      <div className="flex flex-col">
                        <button disabled={i === 0} onClick={() => moveField(active.id, f.id, -1)} className="rounded text-fg-subtle hover:text-fg disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-3 w-3" /></button>
                        <button disabled={i === fields.length - 1} onClick={() => moveField(active.id, f.id, 1)} className="rounded text-fg-subtle hover:text-fg disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-3 w-3" /></button>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-fg">{f.label}</span>
                      {f.locked && <Lock className="h-3 w-3 text-fg-subtle" aria-label="Core field" />}
                      <Badge tone={f.system ? "neutral" : "violet"}>{f.system ? "Built-in" : "Custom"}</Badge>
                      {f.computed && <Badge tone="info">Calculated</Badge>}
                    </div>
                    <span className="font-mono text-[11px] text-fg-subtle">{f.key}</span>
                  </td>
                  <td className="px-4 py-2 text-fg-muted">{FIELD_TYPE_LABELS[f.type]}{f.optionsSource ? <span className="block text-[11px] text-fg-subtle">from {f.optionsSource}</span> : f.options?.length ? <span className="block text-[11px] text-fg-subtle">{f.options.length} options</span> : null}</td>
                  {!active.tabular && <td className="px-4 py-2 text-fg-muted">{f.section ?? "—"}</td>}
                  <td className="max-w-[9rem] truncate px-4 py-2 text-fg-muted">{f.defaultValue === undefined || f.defaultValue === "" ? "—" : Array.isArray(f.defaultValue) ? f.defaultValue.join(", ") : String(f.defaultValue)}</td>
                  <td className="px-4 py-2"><div className="flex justify-center"><Switch size="sm" checked={f.required} disabled={f.locked || f.computed} onChange={(v) => updateField(active.id, f.id, { required: v })} /></div></td>
                  <td className="px-4 py-2"><div className="flex justify-center"><Switch size="sm" checked={f.visible} disabled={f.locked} onChange={(v) => updateField(active.id, f.id, { visible: v })} /></div></td>
                  {isMaster && <td className="px-4 py-2"><div className="flex justify-center"><Switch size="sm" checked={Boolean(f.showInTable)} onChange={(v) => updateField(active.id, f.id, { showInTable: v })} /></div></td>}
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-0.5">
                      <Button variant="ghost" size="icon-sm" onClick={() => setBuilder({ open: true, field: f })} aria-label={`Edit ${f.label}`}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" disabled={f.locked} className="hover:text-red-600" onClick={() => setDeleting(f)} aria-label={`Remove ${f.label}`}><Trash2 /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DynamicFieldBuilder
        open={builder.open}
        onClose={() => setBuilder({ open: false })}
        module={active}
        field={builder.field}
        existingKeys={fields.map((f) => f.key)}
        onSave={(f) => {
          if (builder.field) {
            updateField(active.id, builder.field.id, f);
            toast.success("Field updated", f.label);
          } else {
            addField(active.id, f);
            toast.success("Field added", `“${f.label}” now appears in ${WHERE[active.id]}.`);
          }
          setBuilder({ open: false });
        }}
      />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { removeField(active.id, deleting.id); toast.success("Field removed", deleting.label); } }}
        title={`Remove “${deleting?.label}”?`}
        message={deleting?.system ? "This built-in field will no longer appear. Existing values are kept and the field can be restored with Reset." : "The field disappears from forms and tables. Values already saved on records are kept."}
        confirmLabel="Remove"
      />
      <ConfirmationDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => { resetModule(active.id); toast.success(`${active.label} fields reset`); }}
        title="Reset to default fields?"
        message="Custom fields for this module are removed and built-in fields return to their original labels, order and rules."
        confirmLabel="Reset"
        tone="primary"
      />
      <CustomModal open={previewOpen} onClose={() => setPreviewOpen(false)} size="xl" title={`${active.label} – Preview`} description="Exactly what users will see with the current configuration." footer={<Button onClick={() => setPreviewOpen(false)}>Close</Button>}>
        {active.tabular ? (
          <div className="overflow-x-auto rounded-sm border border-border">
            <table className="w-full text-[12px]">
              <thead className="bg-surface-muted"><tr>{visibleFields(fields).map((f) => <th key={f.id} className="th whitespace-nowrap">{f.label}{f.required && !f.computed && <span className="text-red-500">*</span>}</th>)}</tr></thead>
              <tbody><tr>{visibleFields(fields).map((f) => <td key={f.id} className="td text-fg-subtle">{f.computed ? "auto" : "…"}</td>)}</tr></tbody>
            </table>
          </div>
        ) : (
          <DynamicForm formId="preview-form" fields={fields} sections={active.sections} onSubmit={() => toast.info("Preview only", "Validation passed – nothing was saved.")} columns={3} />
        )}
        {!active.tabular && <div className="mt-4 flex justify-end"><Button type="submit" form="preview-form" variant="secondary">Test validation</Button></div>}
      </CustomModal>
    </div>
  );
}
