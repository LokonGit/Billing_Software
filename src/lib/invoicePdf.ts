import type { InvoiceFormat } from "@/types";

const PAPER: Record<InvoiceFormat["paperSize"], [number, number]> = { A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4] };

/** Page width and height in millimetres for the format's paper and orientation. */
export function pageSizeMm(f: Pick<InvoiceFormat, "paperSize" | "orientation">): [number, number] {
  const [w, h] = PAPER[f.paperSize] ?? PAPER.A4;
  return f.orientation === "landscape" ? [h, w] : [w, h];
}

/**
 * Prints the invoice through the browser (its "Save as PDF" destination produces a vector PDF).
 * Paper size, orientation and margins come from the invoice format.
 */
export function printInvoice(f: InvoiceFormat) {
  const [w, h] = pageSizeMm(f);
  const style = document.createElement("style");
  style.dataset.invoicePage = "1";
  style.textContent = `@media print { @page { size: ${w}mm ${h}mm; margin: ${f.marginMm}mm; @bottom-right { content: none; } }
    ${f.pageBorder ? `body.printing-doc .print-portal::before { content: ""; position: fixed; inset: 0; border: 1.5px solid ${f.borderColor}; pointer-events: none; }` : ""} }`;
  document.head.appendChild(style);
  document.body.classList.add("printing-doc");
  const cleanup = () => {
    document.body.classList.remove("printing-doc");
    style.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  setTimeout(() => window.print(), 60);
}

/**
 * Renders the invoice element to a multi-page PDF file and downloads it.
 * Pages break between table rows / sections (elements marked data-pdf-break), never through text.
 */
export async function downloadInvoicePdf(el: HTMLElement, f: InvoiceFormat, fileName: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  await document.fonts?.ready;
  const imgs = Array.from(el.querySelectorAll("img"));
  await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; }))));

  const scale = 3;
  const canvas = await html2canvas(el, { scale, backgroundColor: "#ffffff", useCORS: true, logging: false });
  const [pw, ph] = pageSizeMm(f);
  const m = f.marginMm;
  const contentW = pw - 2 * m;
  const contentH = ph - 2 * m;
  const pxPerMm = canvas.width / contentW;
  const pageHpx = Math.floor(contentH * pxPerMm);

  // Candidate break positions (bottom edges of rows/sections) in canvas pixels.
  const top = el.getBoundingClientRect().top;
  const breaks = Array.from(el.querySelectorAll<HTMLElement>("[data-pdf-break]"))
    .map((n) => Math.round((n.getBoundingClientRect().bottom - top) * scale))
    .filter((y) => y > 0 && y < canvas.height)
    .sort((a, b) => a - b);

  const slices: [number, number][] = [];
  let start = 0;
  while (start < canvas.height - 2) {
    let end = start + pageHpx;
    if (end >= canvas.height) end = canvas.height;
    else {
      const fit = breaks.filter((y) => y > start + pageHpx * 0.4 && y <= end);
      if (fit.length) end = fit[fit.length - 1];
    }
    slices.push([start, end]);
    start = end;
  }

  const pdf = new jsPDF({ unit: "mm", format: [pw, ph], orientation: pw > ph ? "landscape" : "portrait", compress: true });
  slices.forEach(([y0, y1], i) => {
    if (i > 0) pdf.addPage([pw, ph], pw > ph ? "landscape" : "portrait");
    const part = document.createElement("canvas");
    part.width = canvas.width;
    part.height = y1 - y0;
    const ctx = part.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, part.width, part.height);
    ctx.drawImage(canvas, 0, y0, canvas.width, y1 - y0, 0, 0, canvas.width, y1 - y0);
    pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", m, m, contentW, (y1 - y0) / pxPerMm, undefined, "FAST");
    if (f.pageBorder) {
      pdf.setDrawColor(f.borderColor);
      pdf.setLineWidth(0.4);
      pdf.rect(m - 2, m - 2, contentW + 4, contentH + 4);
    }
    if (slices.length > 1) {
      pdf.setFontSize(7);
      pdf.setTextColor(90);
      pdf.text(`Page ${i + 1} of ${slices.length}`, pw - m, ph - m / 2, { align: "right" });
    }
  });
  pdf.setProperties({ title: fileName.replace(/\.pdf$/, ""), creator: "BillBook" });
  pdf.save(fileName);
}
