"use client";
import { useEffect, type RefObject } from "react";

export function useClickOutside(refs: RefObject<HTMLElement | null>[], handler: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const listener = (e: MouseEvent | TouchEvent) => {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      handler();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && handler();
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
      document.removeEventListener("keydown", onKey);
    };
  }, [refs, handler, enabled]);
}
