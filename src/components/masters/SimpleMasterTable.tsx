"use client";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FormInput } from "@/components/common/FormField";
import { SearchInput } from "@/components/common/SearchInput";
import { useToast } from "@/context/ToastContext";
import { uid } from "@/utils/id";

export interface SimpleField<T> {
  key: keyof T & string;
  label: string;
  type?: "text" | "number";
  required?: boolean;
  placeholder?: string;
  unique?: boolean;
  render?: (row: T) => React.ReactNode;
  min?: number;
  max?: number;
}

/**
 * Generic CRUD table for small lookup masters (units, categories, tax rates, HSN codes).
 * One component serves all of them – only the field definitions differ.
 */
export function SimpleMasterTable<T extends { id: string }>({
  title, description, rows, fields, onSave, onDelete, usage, entityName,
}: {
  title: string;
  description?: string;
  rows: T[];
  fields: SimpleField<T>[];
  onSave: (row: T) => void;
  onDelete: (id: string) => void;
  usage?: (row: T) => number;
  entityName: string;
}) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<T> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<T | null>(null);

  const filtered = useMemo(() => rows.filter((r) => !search || fields.some((f) => String(r[f.key] ?? "").toLowerCase().includes(search.toLowerCase()))), [rows, search, fields]);

  const validate = (draft: Partial<T>) => {
    const e: Record<string, string> = {};
    for (const f of fields) {
      const v = draft[f.key];
      if (f.required && (v === undefined || v === null || String(v).trim() === "")) e[f.key] = `${f.label} is required`;
      else if (f.type === "number" && v !== undefined && String(v) !== "") {
        const n = Number(v);
        if (!Number.isFinite(n)) e[f.key] = "Must be a number";
        else if (f.min !== undefined && n < f.min) e[f.key] = `Must be at least ${f.min}`;
        else if (f.max !== undefined && n > f.max) e[f.key] = `Must be at most ${f.max}`;
      }
      if (f.unique && v && rows.some((r) => r.id !== draft.id && String(r[f.key]).toLowerCase() === String(v).toLowerCase())) e[f.key] = `${f.label} already exists`;
    }
    return e;
  };

  const save = () => {
    if (!editing) return;
    const e = validate(editing);
    setErrors(e);
    if (Object.keys(e).length) return;
    const row = { ...editing } as Record<string, unknown>;
    for (const f of fields) if (f.type === "number") row[f.key] = Number(row[f.key]) || 0;
    if (!row.id) row.id = uid(entityName.slice(0, 3).toLowerCase());
    onSave(row as T);
    toast.success(`${entityName} ${editing.id ? "updated" : "added"}`);
    setEditing(null);
  };

  const columns: Column<T>[] = [
    ...fields.map<Column<T>>((f) => ({
      key: f.key,
      header: f.label,
      align: f.type === "number" ? "right" : "left",
      sortValue: (r) => (f.type === "number" ? Number(r[f.key]) : String(r[f.key] ?? "")),
      render: f.render ?? ((r) => <span className={f === fields[0] ? "font-medium" : "text-fg-muted"}>{String(r[f.key] ?? "—") || "—"}</span>),
    })),
    ...(usage ? [{ key: "usage", header: "Used By", align: "right" as const, sortValue: (r: T) => usage(r), render: (r: T) => <span className="text-fg-muted">{usage(r)} items</span> }] : []),
    {
      key: "actions", header: "Actions", align: "right",
      render: (r) => (
        <div className="flex justify-end gap-0.5">
          <Button variant="ghost" size="icon-sm" onClick={() => { setErrors({}); setEditing(r); }} aria-label="Edit"><Pencil /></Button>
          <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => setDeleting(r)} aria-label="Delete"><Trash2 /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="card">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-[13px] font-bold">{title}</h3>
          {description && <p className="text-[11px] text-fg-muted">{description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <SearchInput value={search} onChange={setSearch} className="sm:w-56" />
          <Button onClick={() => { setErrors({}); setEditing({}); }}><Plus /> Add {entityName}</Button>
        </div>
      </div>
      <DataTable columns={columns} data={filtered} rowKey={(r) => r.id} pageSize={10} />
      <CustomModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        size="sm"
        title={editing?.id ? `Edit ${entityName}` : `Add ${entityName}`}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}
      >
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          {fields.map((f) => (
            <FormInput
              key={f.key}
              label={f.label}
              required={f.required}
              type={f.type === "number" ? "number" : "text"}
              step="any"
              placeholder={f.placeholder}
              value={String(editing?.[f.key] ?? "")}
              error={errors[f.key]}
              onChange={(e) => setEditing((d) => ({ ...d, [f.key]: e.target.value }) as Partial<T>)}
            />
          ))}
          <button type="submit" className="hidden" />
        </form>
      </CustomModal>
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { onDelete(deleting.id); toast.success(`${entityName} deleted`); } }}
        title={`Delete ${entityName.toLowerCase()}?`}
        message={usage && deleting && usage(deleting) > 0 ? `${usage(deleting)} items still use this ${entityName.toLowerCase()}. They will keep the current value.` : "This action cannot be undone."}
      />
    </div>
  );
}
