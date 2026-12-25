"use client";
import { useMemo } from "react";
import { Pencil } from "lucide-react";
import type { Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { FIELD_MODULES } from "@/constants/fieldDefaults";
import { useStock } from "@/hooks/useBusinessData";
import { displayValue, visibleFields } from "@/lib/dynamicFields";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { formatCurrency, formatNumber } from "@/utils/format";

const MONEY = ["purchasePrice", "salesPrice", "mrp"];

/** Read-only item details including live stock position. */
export function ItemViewModal({ item, onClose, onEdit }: { item: Item | null; onClose: () => void; onEdit: (item: Item) => void }) {
  const fields = useFieldStore((s) => s.config.item);
  const stock = useStock();
  const s = item ? stock.get(item.id) : undefined;
  const sections = FIELD_MODULES.find((m) => m.id === "item")!.sections;
  const grouped = useMemo(() => sections.map((sec) => [sec, visibleFields(fields).filter((f) => (f.section ?? sections[sections.length - 1]) === sec)] as const).filter(([, l]) => l.length), [fields, sections]);

  return (
    <CustomModal
      open={Boolean(item)}
      onClose={onClose}
      size="xl"
      title={item?.name}
      description={item ? `${item.code} · ${item.category}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {item && <Button onClick={() => onEdit(item)}><Pencil /> Edit Item</Button>}
        </>
      }
    >
      {item && s && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Current Stock", `${formatNumber(s.current)} ${item.unit}`],
              ["Stock Value", formatCurrency(s.value)],
              ["Purchased / Sold", `${formatNumber(s.purchased)} / ${formatNumber(s.sold)}`],
              ["Status", <StatusBadge key="s" status={s.status} />],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-sm border border-border bg-surface-muted p-3">
                <p className="text-[11px] text-fg-muted">{k}</p>
                <p className="mt-1 text-[13px] font-bold tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          {grouped.map(([section, list]) => (
            <div key={section}>
              <p className="mb-2 text-[12px] font-bold text-th">{section}</p>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-3">
                {list.map((f) => (
                  <div key={f.id} className={f.wide ? "sm:col-span-3" : undefined}>
                    <dt className="text-[11px] text-fg-muted">{f.label}</dt>
                    <dd className="mt-0.5 text-[12px] font-medium text-fg">
                      {MONEY.includes(f.key) ? formatCurrency(Number(item[f.key]) || 0) : f.key === "gstRate" ? `${item.gstRate}%` : displayValue(f, item[f.key])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </CustomModal>
  );
}
