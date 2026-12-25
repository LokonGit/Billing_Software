"use client";
import { useEffect, useState } from "react";
import { decodeEInvoiceCopy, type EInvoiceCopy } from "@/lib/einvoice";
import { amountInWords, formatDate, formatNumber } from "@/utils/format";

/**
 * E-invoice copy opened by scanning the QR code printed on a bill. Public (no sign-in): the bill's
 * details are carried in the link after "#", so nothing is looked up or sent to a server.
 */
export default function EInvoiceCopyPage() {
  const [copy, setCopy] = useState<EInvoiceCopy | null | undefined>(undefined);
  useEffect(() => {
    const read = () => {
      const m = window.location.hash.match(/[#&]d=([A-Za-z0-9_-]+)/);
      setCopy(m ? decodeEInvoiceCopy(m[1]) : null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (copy) document.title = `e-Invoice ${copy.no} · ${copy.s[0] || "BillBook"}`;
  }, [copy]);

  if (copy === undefined) return <main className="min-h-screen bg-white" />;
  if (!copy) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eef1f7] p-6 text-center text-[14px] text-[#222]">
        <div className="max-w-sm rounded border border-[#c9d1e3] bg-white p-6 shadow-sm">
          <h1 className="mb-2 text-[18px] font-bold text-[#1c3f94]">e-Invoice copy not found</h1>
          <p>This link is incomplete. Scan the QR code on the bill again.</p>
        </div>
      </main>
    );
  }

  const [taxable, cgst, sgst, igst, other, roundOff, grand] = copy.tot;
  const rows: [string, number][] = [
    ["Taxable Amount", taxable],
    ...(igst ? [["IGST", igst] as [string, number]] : [["CGST", cgst] as [string, number], ["SGST", sgst] as [string, number]]),
    ...(other ? [["Other Charges", other] as [string, number]] : []),
    ...(roundOff ? [["Round Off", roundOff] as [string, number]] : []),
  ];
  const party = (title: string, [name, gstin, addr, state]: EInvoiceCopy["s"]) => (
    <div className="rounded border border-[#d5dbe8] p-3">
      <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#1c3f94]">{title}</div>
      <div className="text-[15px] font-bold">{name || "—"}</div>
      {addr && <div className="whitespace-pre-line text-[13px]">{addr}</div>}
      {state && <div className="text-[13px]">{state}</div>}
      {gstin && <div className="mt-0.5 text-[13px] font-bold">GSTIN: {gstin}</div>}
    </div>
  );

  return (
    <main className="min-h-screen bg-[#eef1f7] px-3 py-4 text-[#1a1a1a] sm:py-8" style={{ colorScheme: "light" }}>
      <article className="mx-auto max-w-3xl overflow-hidden rounded border border-[#c9d1e3] bg-white shadow-sm" data-testid="einvoice-copy">
        <header className="bg-[#1c3f94] px-4 py-3 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] opacity-80">e-Invoice copy</div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-[20px] font-bold">{copy.t || "Tax Invoice"} {copy.no}</h1>
            <span className="text-[13px]">Date: {formatDate(copy.dt)}</span>
          </div>
        </header>

        <div className="space-y-3 p-4">
          {copy.irn ? (
            <div className="rounded border border-[#b9d8b9] bg-[#f1faf1] p-3 text-[13px]">
              <div className="mb-1 font-bold text-[#1f6b1f]">✓ e-Invoice registered (IRN generated)</div>
              <div className="break-all font-mono text-[12px]"><b className="font-sans">IRN:</b> {copy.irn}</div>
              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                {copy.ack && <span><b>Ack No.:</b> {copy.ack}</span>}
                {copy.ackDt && <span><b>Ack Date:</b> {formatDate(copy.ackDt.slice(0, 10))}</span>}
                {copy.ewb && <span><b>e-Way Bill:</b> {copy.ewb}</span>}
              </div>
            </div>
          ) : (
            <div className="rounded border border-[#e3d3a6] bg-[#fdf8ea] p-3 text-[13px]">IRN not generated for this bill yet. This is a copy of the bill as issued.</div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {party("Seller", copy.s)}
            {party("Buyer", copy.b)}
          </div>
          {copy.pos && <div className="text-[13px]"><b>Place of Supply:</b> {copy.pos}</div>}

          <ul className="space-y-2 sm:hidden">
            {copy.it.map(([name, hsn, qty, unit, rate, tx, gst, amt], i) => (
              <li key={i} className="rounded border border-[#d5dbe8] p-2.5 text-[13px]">
                <div className="flex justify-between gap-2 font-bold"><span>{i + 1}. {name}</span><span className="tabular-nums">{formatNumber(amt, 2)}</span></div>
                <div className="text-[12px] text-[#555]">{formatNumber(qty, Number.isInteger(qty) ? 0 : 2)} {unit} × {formatNumber(rate, 2)} · Taxable {formatNumber(tx, 2)} · GST {gst}%{hsn ? ` · HSN ${hsn}` : ""}</div>
              </li>
            ))}
            {copy.more > 0 && <li className="text-[12px] italic text-[#555]">+ {copy.more} more item{copy.more > 1 ? "s" : ""} – see the printed bill</li>}
          </ul>
          <div className="hidden overflow-x-auto rounded border border-[#d5dbe8] sm:block">
            <table className="w-full min-w-[520px] border-collapse text-[13px]">
              <thead className="bg-[#e8edf7] text-left text-[12px]">
                <tr>
                  <th className="px-2 py-1.5">#</th><th className="px-2 py-1.5">Item</th><th className="px-2 py-1.5">HSN</th>
                  <th className="px-2 py-1.5 text-right">Qty</th><th className="px-2 py-1.5 text-right">Rate</th><th className="px-2 py-1.5 text-right">Taxable</th>
                  <th className="px-2 py-1.5 text-right">GST</th><th className="px-2 py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {copy.it.map(([name, hsn, qty, unit, rate, tx, gst, amt], i) => (
                  <tr key={i} className="border-t border-[#e3e7f0]">
                    <td className="px-2 py-1.5">{i + 1}</td><td className="px-2 py-1.5 font-bold">{name}</td><td className="px-2 py-1.5">{hsn}</td>
                    <td className="px-2 py-1.5 text-right">{formatNumber(qty, Number.isInteger(qty) ? 0 : 2)} {unit}</td>
                    <td className="px-2 py-1.5 text-right">{formatNumber(rate, 2)}</td><td className="px-2 py-1.5 text-right">{formatNumber(tx, 2)}</td>
                    <td className="px-2 py-1.5 text-right">{gst}%</td><td className="px-2 py-1.5 text-right">{formatNumber(amt, 2)}</td>
                  </tr>
                ))}
                {copy.more > 0 && <tr className="border-t border-[#e3e7f0]"><td colSpan={8} className="px-2 py-1.5 italic text-[#555]">+ {copy.more} more item{copy.more > 1 ? "s" : ""} – see the printed bill</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="ml-auto w-full max-w-xs space-y-0.5 text-[13px]">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><span className="tabular-nums">{formatNumber(v, 2)}</span></div>)}
            <div className="mt-1 flex justify-between rounded bg-[#1c3f94] px-2 py-1 text-[15px] font-bold text-white"><span>Grand Total</span><span className="tabular-nums">₹ {formatNumber(grand, 2)}</span></div>
          </div>
          <div className="text-[12.5px]"><b>Amount in words:</b> {amountInWords(grand)}</div>
        </div>
        <footer className="border-t border-[#e3e7f0] bg-[#f7f8fb] px-4 py-2 text-center text-[11px] text-[#666]">Copy generated by BillBook from the QR code on the bill.</footer>
      </article>
    </main>
  );
}
