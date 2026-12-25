"use client";
import { useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import { balanceSheet, type BalanceSheetSection } from "@/lib/statements";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { financialYear } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";
import { TForm, TSide, type TBlock } from "./StatementTable";

const toBlocks = (sections: BalanceSheetSection[]): TBlock[] =>
  sections.map((s) => {
    if (s.lines.length === 1) {
      // A single ledger: drill straight into it (GST shows its sub-ledgers as the breakdown).
      const l = s.lines[0];
      return { key: s.key, label: s.label, amount: s.amount, href: l.href, lines: l.detail ?? (l.label !== s.label ? [l] : undefined) };
    }
    return { key: s.key, label: s.label, amount: s.amount, lines: s.lines };
  });

/**
 * Balance Sheet as on any date, built from ledger balances of the centralised journal.
 * Liabilities + Capital (incl. current profit) equals Assets because every entry balances –
 * no figure is forced to balance.
 */
export function BalanceSheetReport() {
  const books = useBooks();
  const fyStartMonth = useSettingsStore((s) => s.general.financialYearStart);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  const [period, setPeriod] = usePeriod();
  const [view, setView] = useState<"summary" | "detailed">("summary");
  const asOn = period.to;
  const fy = financialYear(asOn, fyStartMonth);
  const fyStart = fy.from < begin ? begin : fy.from;
  const bs = useMemo(() => balanceSheet(books, asOn, fyStart), [books, asOn, fyStart]);
  const tallied = Math.abs(bs.difference) < 0.01;

  const excel = () => {
    const rows: { side: string; group: string; ledger: string; amount: number }[] = [];
    for (const [side, secs] of [["Liabilities", bs.liabilities], ["Assets", bs.assets]] as const) {
      for (const s of secs) {
        rows.push({ side, group: s.label, ledger: "", amount: s.amount });
        for (const l of s.lines) rows.push({ side, group: s.label, ledger: l.label, amount: l.amount });
      }
      rows.push({ side, group: "TOTAL", ledger: "", amount: side === "Assets" ? bs.totalAssets : bs.totalLiabilities });
    }
    exportToExcel(`balance-sheet-${asOn}`, rows, [
      { header: "Side", value: (r) => r.side }, { header: "Group", value: (r) => r.group }, { header: "Ledger", value: (r) => r.ledger }, { header: "Amount", value: (r) => r.amount },
    ]);
  };

  const stock = bs.assets.find((s) => s.key === "stock")?.amount ?? 0;
  const capital = bs.liabilities.find((s) => s.key === "capital")?.amount ?? 0;

  return (
    <ReportPage
      title="Balance Sheet"
      description={`Financial position from the ledger · stock at cost (${books.method === "FIFO" ? "FIFO" : "weighted average"})`}
      period={period}
      asOn
      onExcel={excel}
      filters={<PeriodPicker value={period} onChange={setPeriod} asOn />}
      toolbarRight={<ViewToggle value={view} onChange={setView} options={[{ value: "summary", label: "Condensed" }, { value: "detailed", label: "Detailed" }]} />}
      aside={
        <SummaryStrip
          className="no-print mb-3"
          items={[
            { label: "Total Assets", value: formatCurrency(bs.totalAssets) },
            { label: "Liabilities + Capital", value: formatCurrency(bs.totalLiabilities) },
            { label: "Capital Account", value: formatCurrency(capital), hint: "incl. current profit" },
            { label: `Net ${bs.netProfit >= 0 ? "Profit" : "Loss"} (FY to date)`, value: formatCurrency(Math.abs(bs.netProfit)), tone: bs.netProfit >= 0 ? "positive" : "negative", href: "/reports/profit-loss", hint: `${formatDate(fyStart)} – ${formatDate(asOn)}` },
            { label: "Stock-in-Hand", value: formatCurrency(stock), href: "/reports/stock", hint: `at cost · ${books.method}` },
            {
              label: "Difference",
              value: <span className="inline-flex items-center gap-1">{tallied ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{formatCurrency(bs.difference)}</span>,
              tone: tallied ? "positive" : "negative",
              hint: tallied ? "Assets = Liabilities + Capital" : "Books do not tally – check unbalanced entries",
            },
          ]}
        />
      }
    >
      <TForm
        left={<TSide title="Liabilities & Capital" blocks={toBlocks(bs.liabilities)} total={bs.totalLiabilities} detailed={view === "detailed"} />}
        right={<TSide title="Assets" blocks={toBlocks(bs.assets)} total={bs.totalAssets} detailed={view === "detailed"} />}
      />
      <div className="border-t border-border px-3 py-2 text-[11px] text-fg-muted">
        Sundry debtors and creditors are classified by each party&apos;s actual balance (a debit balance with a creditor is shown as an advance). Bill-wise check: pending sales documents {formatCurrency(bs.salesOutstanding)}, pending purchase documents {formatCurrency(bs.purchaseOutstanding)}; the difference from the ledger is unadjusted advances.
      </div>
    </ReportPage>
  );
}
