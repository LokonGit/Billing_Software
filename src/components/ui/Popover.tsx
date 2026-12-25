"use client";
import { useLayoutEffect, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Floating panel positioned under an anchor, rendered in a portal so it is never
 * clipped by scrolling containers (e.g. the invoice item grid).
 */
export function Popover({ anchorRef, open, children, minWidth = 320, panelRef }: { anchorRef: RefObject<HTMLElement | null>; open: boolean; children: ReactNode; minWidth?: number; panelRef?: RefObject<HTMLDivElement | null> }) {
  const [pos, setPos] = useState<{ top: number; left: number; width: number; flip: boolean } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const width = Math.max(r.width, minWidth);
      const left = Math.min(r.left, window.innerWidth - width - 8);
      const flip = window.innerHeight - r.bottom < 300 && r.top > 300;
      setPos({ top: flip ? r.top - 4 : r.bottom + 4, left: Math.max(8, left), width, flip });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, anchorRef, minWidth]);

  if (!open || !pos || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={panelRef}
      style={{ top: pos.top, left: pos.left, width: pos.width, transform: pos.flip ? "translateY(-100%)" : undefined }}
      className="fixed z-[60] animate-fade-in overflow-hidden border border-border-strong bg-surface shadow-pop"
    >
      {children}
    </div>,
    document.body,
  );
}
