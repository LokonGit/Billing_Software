"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Settings2 } from "lucide-react";
import type { Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { DynamicForm } from "@/components/common/DynamicForm";
import { FIELD_MODULES } from "@/constants/fieldDefaults";
import { useToast } from "@/context/ToastContext";
import { normalizeItem, toFormValues } from "@/lib/masterRecords";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useMasterStore } from "@/lib/store/useMasterStore";

/** Add/Edit Item – the form is generated from the Item Master field configuration. */
export function ItemFormModal({ open, onClose, item }: { open: boolean; onClose: () => void; item?: Item | null }) {
  const fields = useFieldStore((s) => s.config.item);
  const items = useMasterStore((s) => s.items);
  const addItem = useMasterStore((s) => s.addItem);
  const updateItem = useMasterStore((s) => s.updateItem);
  const toast = useToast();
  const sections = FIELD_MODULES.find((m) => m.id === "item")!.sections;
  const initial = useMemo(() => (item ? toFormValues(item, fields) : undefined), [item, fields]);

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      size="xl"
      title={item ? `Edit Item – ${item.name}` : "Add New Item"}
      description="Fields, labels and validation follow Settings → Field Customization → Item Master."
      footer={
        <>
          <Link href="/settings/fields?module=item" className="mr-auto inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-primary">
            <Settings2 className="h-3.5 w-3.5" /> Customize fields
          </Link>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="item-form">{item ? "Save Changes" : "Add Item"}</Button>
        </>
      }
    >
      {open && (
        <DynamicForm
          key={item?.id ?? "new"}
          formId="item-form"
          fields={fields}
          sections={sections}
          initialValues={initial}
          columns={3}
          onSubmit={(values) => {
            const code = String(values.code ?? "").trim().toLowerCase();
            if (items.some((i) => i.code.toLowerCase() === code && i.id !== item?.id)) {
              toast.error("Duplicate item code", `Another item already uses “${values.code}”.`);
              return;
            }
            const data = normalizeItem(values);
            if (item) {
              updateItem(item.id, data);
              toast.success("Item updated", data.name);
            } else {
              addItem(data);
              toast.success("Item added", `${data.name} is now available in Sales & Purchase bills.`);
            }
            onClose();
          }}
        />
      )}
    </CustomModal>
  );
}
