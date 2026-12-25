import { Badge, type BadgeTone } from "@/components/ui/Badge";

const MAP: Record<string, BadgeTone> = {
  Active: "success", Paid: "success", "In Stock": "success", "Not Due": "info", Debtor: "info", Purchase: "violet",
  Inactive: "neutral", Draft: "neutral", Cancelled: "neutral", Invited: "info", Disabled: "neutral",
  Partial: "warning", "Low Stock": "warning", "Due Today": "warning", Both: "primary",
  Unpaid: "danger", Overdue: "danger", "Out of Stock": "danger", Creditor: "violet",
  Starter: "neutral", Growth: "info", Professional: "primary", Enterprise: "violet",
  Receivable: "success", Payable: "warning", Sales: "info",
};

/** Consistent colour coding for statuses across modules. */
export function StatusBadge({ status, tone }: { status: string; tone?: BadgeTone }) {
  return (
    <Badge tone={tone ?? MAP[status] ?? "neutral"} dot>
      {status}
    </Badge>
  );
}
