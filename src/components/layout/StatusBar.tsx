"use client";
import { useEffect, useState } from "react";
import { SHORTCUT_MAP } from "@/constants/shortcuts";
import { useShortcutContext } from "@/context/ShortcutContext";
import { KeyCombo } from "@/components/shortcuts/Kbd";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { financialYear, todayISO } from "@/utils/date";
import { formatDate } from "@/utils/format";

const PRIORITY = ["form.save", "form.saveVoucher", "form.savePrint", "form.saveDraft", "form.date", "form.party", "form.mode", "form.account", "form.autoAllocate", "form.addRow", "form.close", "list.new", "report.period", "report.print", "report.pdf", "report.export"];
const VERSION = "2.0";

function Segment({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`flex h-full shrink-0 items-center border-r border-border-strong/60 px-2 ${className}`}>{children}</span>;
}

/** Bottom status bar: company, financial year, user, clock and the shortcuts of the current screen. */
export function StatusBar() {
  const { active, keysFor, setHelpOpen } = useShortcutContext();
  const company = useSettingsStore((s) => s.general.companyName);
  const gstin = useSettingsStore((s) => s.general.gstin);
  const fyStart = useSettingsStore((s) => s.general.financialYearStart);
  const user = useSettingsStore((s) => s.users.find((u) => u.id === s.auth.userId));
  const fy = financialYear(todayISO(), fyStart);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const shown = PRIORITY.filter((id) => active.includes(id) && keysFor(id)).slice(0, 7);

  return (
    <footer className="no-print bar-status sticky bottom-0 z-20 hidden h-[22px] items-stretch overflow-hidden border-t border-border-strong text-[11px] font-bold text-fg md:flex">
      <Segment className="uppercase">{company || "Company not set"}{gstin && <span className="ml-1 font-normal">[ {gstin} ]</span>}</Segment>
      <Segment>F.Y. : {fy.from.slice(0, 4)}-{fy.to.slice(0, 4)}</Segment>
      <Segment className="uppercase text-linkred">{user?.name ?? "—"}</Segment>
      <Segment className="hidden xl:flex">Version : {VERSION}</Segment>
      <Segment className="text-th">{now ? `${formatDate(now.toISOString().slice(0, 10))} ${now.toTimeString().slice(0, 5)}` : ""}</Segment>
      <span className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden px-2 font-normal">
        {shown.map((id) => (
          <span key={id} className="flex shrink-0 items-center gap-1">
            <KeyCombo keys={keysFor(id)} />
            <span>{SHORTCUT_MAP.get(id)?.label.replace(/ \(.*\)$/, "")}</span>
          </span>
        ))}
      </span>
      <span className="flex shrink-0 items-center gap-3 border-l border-border-strong/60 px-2 font-normal">
        <span className="flex items-center gap-1"><KeyCombo keys={keysFor("nav.palette")} /> Commands</span>
        <button onClick={() => setHelpOpen(true)} className="flex items-center gap-1 hover:underline"><KeyCombo keys={keysFor("nav.help")} /> Shortcuts</button>
      </span>
    </footer>
  );
}
