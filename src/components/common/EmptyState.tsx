import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
      <div className="mb-2 text-th opacity-70 [&_svg]:h-6 [&_svg]:w-6">{icon ?? <Inbox />}</div>
      <p className="text-[12px] font-bold text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[11px] text-fg-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
