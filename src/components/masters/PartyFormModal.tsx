"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Settings2 } from "lucide-react";
import type { Party } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { DynamicForm } from "@/components/common/DynamicForm";
import { FIELD_MODULES } from "@/constants/fieldDefaults";
import { useToast } from "@/context/ToastContext";
import { normalizeParty, toFormValues } from "@/lib/masterRecords";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useMasterStore } from "@/lib/store/useMasterStore";

/** Add/Edit Party – generated from the Party Master field configuration. */
export function PartyFormModal({ open, onClose, party, defaultType, onSaved }: { open: boolean; onClose: () => void; party?: Party | null; defaultType?: Party["type"]; onSaved?: (p: Party) => void }) {
  const fields = useFieldStore((s) => s.config.party);
  const parties = useMasterStore((s) => s.parties);
  const addParty = useMasterStore((s) => s.addParty);
  const updateParty = useMasterStore((s) => s.updateParty);
  const toast = useToast();
  const sections = FIELD_MODULES.find((m) => m.id === "party")!.sections;
  const initial = useMemo(() => (party ? toFormValues(party, fields) : defaultType ? { type: defaultType } : undefined), [party, fields, defaultType]);

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      size="xl"
      title={party ? `Edit Party – ${party.name}` : "Add New Party"}
      description="Debtors (sales parties), creditors (purchase parties) or both. Fields follow Settings → Field Customization → Party Master."
      footer={
        <>
          <Link href="/settings/fields?module=party" className="mr-auto inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-primary">
            <Settings2 className="h-3.5 w-3.5" /> Customize fields
          </Link>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="party-form">{party ? "Save Changes" : "Add Party"}</Button>
        </>
      }
    >
      {open && (
        <DynamicForm
          key={party?.id ?? `new-${defaultType}`}
          formId="party-form"
          fields={fields}
          sections={sections}
          initialValues={initial}
          columns={3}
          onSubmit={(values) => {
            const gstin = String(values.gstin ?? "").toUpperCase();
            if (gstin && parties.some((p) => p.gstin === gstin && p.id !== party?.id)) {
              toast.error("Duplicate GSTIN", "Another party is registered with this GSTIN.");
              return;
            }
            const data = normalizeParty(values);
            if (party) {
              updateParty(party.id, data);
              toast.success("Party updated", data.name);
              onSaved?.({ ...party, ...data });
            } else {
              const created = addParty(data);
              toast.success("Party added", `${data.name} is available in ${data.type === "Creditor" ? "purchase" : data.type === "Debtor" ? "sales" : "sales & purchase"} bills.`);
              onSaved?.(created);
            }
            onClose();
          }}
        />
      )}
    </CustomModal>
  );
}
