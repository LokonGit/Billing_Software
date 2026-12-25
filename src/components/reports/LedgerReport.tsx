"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef } from "react";
import { BookOpen, ExternalLink } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Kbd } from "@/components/shortcuts/Kbd";
import { LedgerSelect } from "@/components/vouchers/AccountSelect";
import { GROUP_MAP } from "@/constants/accounts";
import { useShortcut } from "@/context/ShortcutContext";
import { useBooks } from "@/hooks/useBusinessData";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { formatCurrency } from "@/utils/format";
import { exportLedger, LedgerStatement, useLedger } from "./LedgerStatement";
import { PeriodPicker, ReportPage, usePeriod } from "./ReportKit";

/**
 * Ledger Account for any account in the books – party, bank, cash or general ledger –
 * in the conventional Date · Particulars · Vch Type · Vch No · Debit · Credit · Balance form.
 * Accepts `?account=` or `?party=` so other screens can drill down straight into it.
 */
export function LedgerReport() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const books = useBooks();
  const parties = useMasterStore((s) => s.parties);
  const [period, setPeriod] = usePeriod();
  const selectRef = useRef<HTMLDivElement>(null);
  const accountId = params.get("account") ?? params.get("party") ?? "";
  const info = books.accounts.get(accountId);
  const data = useLedger(books, accountId, period.from, period.to);
  const party = info?.kind === "party" ? parties.find((p) => p.id === accountId) : undefined;
  const position = party ? books.outstanding.positions.get(party.id) : undefined;

  useShortcut("form.party", () => selectRef.current?.querySelector("select")?.focus());

  const choose = (id: string) => {
    const q = new URLSearchParams(params.toString());
    q.delete("party");
    if (id) q.set("account", id);
    else q.delete("account");
    router.replace(`${pathname}?${q.toString()}`);
  };

  const subtitle = useMemo(() => {
    if (!info) return undefined;
    const group = GROUP_MAP.get(info.group)?.name ?? "";
    return `${info.name} · ${group}${party?.gstin ? ` · GSTIN ${party.gstin}` : ""}`;
  }, [info, party]);

  return (
    <ReportPage
      title="Ledger Account"
      description="Statement of any party, bank, cash or general ledger, with drill-down to every voucher"
      period={period}
      subtitle={subtitle}
      onExcel={() => data && info && exportLedger(info.name, data, period.from)}
      filters={
        <>
          <div ref={selectRef} className="flex items-center gap-1.5">
            <LedgerSelect value={accountId} onChange={choose} className="h-8 w-72" placeholder="Select ledger account…" />
            <Kbd id="form.party" />
          </div>
          <PeriodPicker value={period} onChange={setPeriod} />
        </>
      }
      toolbarRight={
        info && info.href && info.href !== "#" && !info.href.startsWith("/reports/ledger") ? (
          <Link href={info.href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            {info.kind === "party" ? "Party profile" : info.kind === "bank" ? "Bank account" : "Open account"} <ExternalLink className="h-3 w-3" />
          </Link>
        ) : undefined
      }
    >
      {!data || !info ? (
        <EmptyState icon={<BookOpen />} title="Select a ledger account" description="Choose any party, bank, cash or general ledger to view its statement. Press F4 to jump to the account list." />
      ) : (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-border px-3 py-2 text-[11px] text-fg-muted">
            <span><span className="font-bold text-fg">{info.name}</span> · {GROUP_MAP.get(info.group)?.name}</span>
            {party && <span>{[party.city, party.state].filter(Boolean).join(", ")}{party.mobile ? ` · ${party.mobile}` : ""}</span>}
            {position && (
              <>
                <span>Pending receivable <b className="text-fg">{formatCurrency(position.receivable)}</b></span>
                <span>Pending payable <b className="text-fg">{formatCurrency(position.payable)}</b></span>
                {(position.advanceReceived > 0 || position.advancePaid > 0) && <span>On account <b className="text-fg">{formatCurrency(position.advanceReceived || position.advancePaid)}</b> {position.advanceReceived ? "received" : "paid"}</span>}
              </>
            )}
          </div>
          <LedgerStatement data={data} from={period.from} to={period.to} />
        </>
      )}
    </ReportPage>
  );
}
