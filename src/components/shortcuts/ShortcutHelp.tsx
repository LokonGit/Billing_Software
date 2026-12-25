"use client";
import Link from "next/link";
import { CustomModal } from "@/components/ui/Modal";
import { SHORTCUTS, type ShortcutGroup } from "@/constants/shortcuts";
import { useShortcutContext } from "@/context/ShortcutContext";
import { Kbd } from "./Kbd";

const ORDER: ShortcutGroup[] = ["Navigation", "Vouchers", "Masters", "Reports", "Voucher Entry", "General"];

/** Ctrl+/: quick reference of all keyboard shortcuts (current bindings). */
export function ShortcutHelp() {
  const { helpOpen, setHelpOpen, keysFor } = useShortcutContext();
  return (
    <CustomModal
      open={helpOpen}
      onClose={() => setHelpOpen(false)}
      size="xl"
      title="Keyboard Shortcuts"
      description="Shortcuts never fire while you type ordinary text. Plain keys need a modifier (Ctrl / Alt) or a function key."
      footer={<Link href="/settings/shortcuts" onClick={() => setHelpOpen(false)} className="text-[12px] font-medium text-primary hover:underline">Customise shortcuts →</Link>}
    >
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {ORDER.map((g) => (
          <div key={g}>
            <p className="section-title mb-1.5 border-b border-border pb-1">{g}</p>
            <ul>
              {SHORTCUTS.filter((s) => s.group === g && keysFor(s.id)).map((s) => (
                <li key={s.id} className="flex h-7 items-center justify-between gap-3">
                  <span className="truncate text-fg-muted">{s.label}</span>
                  <Kbd id={s.id} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </CustomModal>
  );
}
