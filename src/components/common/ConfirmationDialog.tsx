"use client";
import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";

export function ConfirmationDialog({
  open, onClose, onConfirm, title, message, confirmLabel = "Delete", tone = "danger",
}: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: ReactNode; confirmLabel?: string; tone?: "danger" | "primary" }) {
  return (
    <CustomModal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="flex gap-3 py-1">
        <span className={tone === "danger" ? "shrink-0 text-[rgb(var(--cr))]" : "shrink-0 text-th"}>
          <AlertTriangle className="h-8 w-8" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[12px] font-bold text-fg">{title}</h3>
          <div className="mt-1 text-[12px] text-fg-muted">{message}</div>
        </div>
      </div>
    </CustomModal>
  );
}
