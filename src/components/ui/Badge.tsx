import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "primary" | "violet";

const TONES: Record<BadgeTone, string> = {
  neutral: "border-[#9aa4b2] bg-[#eef0f3] text-[#333] dark:border-[#4a5568] dark:bg-[#232a36] dark:text-[#cfd6e2]",
  success: "border-[#3c8d3c] bg-[#e5f5e5] text-[#0a5c0a] dark:border-[#2f7a45] dark:bg-[#123120] dark:text-[#8fe0a8]",
  warning: "border-[#c99a1c] bg-[#fff6d6] text-[#7a5200] dark:border-[#9c7a1c] dark:bg-[#352c10] dark:text-[#f5d27a]",
  danger: "border-[#c0392b] bg-[#fde8e6] text-[#a00000] dark:border-[#a23a3a] dark:bg-[#3a1717] dark:text-[#ff9c9c]",
  info: "border-[#3a78c2] bg-[#e4f0fc] text-[#0a3f8a] dark:border-[#3d6aa8] dark:bg-[#16294a] dark:text-[#9cc4ff]",
  primary: "border-[#00008b] bg-[#e6e9ff] text-[#000080] dark:border-[#5470c8] dark:bg-[#1b2550] dark:text-[#b3c3ff]",
  violet: "border-[#7d4cc2] bg-[#f1e9fc] text-[#4b1e8a] dark:border-[#6b4ea8] dark:bg-[#2a1d45] dark:text-[#cdb6ff]",
};

export function Badge({ tone = "neutral", children, dot, className }: { tone?: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap border px-1.5 text-[11px] font-bold leading-[16px]", TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 bg-current opacity-80" />}
      {children}
    </span>
  );
}
