"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

const SIZES = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl", "2xl": "max-w-6xl" };

export interface CustomModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof SIZES;
  className?: string;
  bodyClassName?: string;
}

/* Page scroll is locked while any dialog is open. A counter keeps stacked dialogs
   (e.g. "Add party" opened from the party picker) from leaving the page locked. */
let openDialogs = 0;
/** Open dialogs, oldest first – Esc belongs to the last one. */
const escStack: object[] = [];
function lockScroll() {
  openDialogs += 1;
  document.body.style.overflow = "hidden";
}
function unlockScroll() {
  openDialogs = Math.max(0, openDialogs - 1);
  if (openDialogs === 0) document.body.style.overflow = "";
}

/** Accessible modal dialog rendered in a portal. */
export function CustomModal({ open, onClose, title, description, children, footer, size = "md", className, bodyClassName }: CustomModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Element that had focus when the dialog opened (read during render – autofocus inside the dialog runs before effects).
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== "undefined") opener.current = document.activeElement as HTMLElement | null;
  wasOpen.current = open;
  useEffect(() => {
    if (!open) return;
    // Esc closes only the top-most dialog; preventDefault marks the key as used, so the Esc
    // "close / back" shortcut of the screen underneath does not also fire once the dialog is gone.
    const token = {};
    escStack.push(token);
    // Give focus back to where it was (e.g. the bill field that opened a picker) when the dialog closes.
    const returnTo = opener.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || escStack[escStack.length - 1] !== token) return;
      e.preventDefault();
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      document.removeEventListener("keydown", onKey);
      const i = escStack.lastIndexOf(token);
      if (i >= 0) escStack.splice(i, 1);
      if (returnTo && returnTo !== document.body && document.contains(returnTo)) window.setTimeout(() => {
        if (document.contains(returnTo) && (document.activeElement === document.body || !document.activeElement)) returnTo.focus({ preventScroll: true });
      }, 0);
      unlockScroll();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="no-print absolute inset-0 animate-fade-in bg-black/30" onClick={onClose} />
      <div className={cn("win relative flex max-h-[92vh] w-full animate-scale-in flex-col overflow-hidden shadow-pop", SIZES[size], className)}>
        <div className="win-title bar-title no-print shrink-0">
          <img src="/logo.svg" alt="" className="h-3.5 w-3.5" />
          <h2 className="min-w-0 flex-1 truncate text-[12px] font-bold text-fg">{title ?? "BillBook"}</h2>
          <button onClick={onClose} className="flex h-[17px] w-[21px] items-center justify-center rounded-sm border border-[#a33] bg-gradient-to-b from-[#e88] to-[#c33] text-white hover:brightness-110" aria-label="Close">
            <X className="h-3 w-3" strokeWidth={3} />
          </button>
        </div>
        {description && <p className="no-print cream-strip shrink-0 border-b border-border px-3 py-1 text-[11px] text-fg-muted">{description}</p>}
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-3 py-3 scrollbar-thin", bodyClassName)}>{children}</div>
        {footer && <div className="no-print flex flex-wrap items-center justify-end gap-1.5 border-t border-border-strong/60 px-3 py-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
