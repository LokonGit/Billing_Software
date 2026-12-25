import { describe, expect, it } from "vitest";
import { buildEInvoiceCopy, decodeEInvoiceCopy, encodeEInvoiceCopy, hasIrn } from "@/lib/einvoice";
import { calcTotals } from "@/lib/billing";
import type { Bill, GeneralSettings } from "@/types";

const seller = { companyName: "Test Traders", gstin: "27ABCDE1234F1Z5", address: "12 Market Road", city: "Pune", pin: "411001", state: "Maharashtra" } as GeneralSettings;
const lines = [{ id: "l1", itemId: "i1", itemName: "Widget", itemCode: "", description: "", hsn: "8471", qty: 10, unit: "Pcs", rate: 100, discountPct: 0, discountAmt: 0, gstRate: 12 }];
const bill = {
  id: "b1", type: "sales", number: "INV-0001", date: "2026-12-24", dueDate: "2026-12-24", partyId: "p1", partyName: "Alpha Retail", partyGstin: "", partyPhone: "",
  billingAddress: "Pune", shippingAddress: "", state: "Maharashtra", pin: "", placeOfSupply: "Maharashtra", supplierInvoiceNo: "", referenceNo: "", extra: {},
  lines, additionalCharges: 0, chargesLabel: "", notes: "", payments: [], status: "Unpaid", createdAt: "", updatedAt: "",
  totals: calcTotals(lines, 0, [], { interState: false, priceIncludesTax: false, roundOff: "nearest" }),
  einvoice: { irn: "f".repeat(64), ackNo: "112410000012345", ackDate: "2026-12-24" },
} as unknown as Bill;

describe("e-invoice copy carried by the QR code", () => {
  it("round-trips through the compressed link and keeps the amounts", () => {
    const data = encodeEInvoiceCopy(buildEInvoiceCopy(bill, seller, "Tax Invoice"));
    expect(data).toMatch(/^z[A-Za-z0-9_-]+$/);
    const copy = decodeEInvoiceCopy(data)!;
    expect(copy.no).toBe("INV-0001");
    expect(copy.irn).toBe("f".repeat(64));
    expect(copy.it[0][0]).toBe("Widget");
    expect(copy.it[0][7]).toBe(1120);
    expect(copy.tot[6]).toBe(1120);
  });
  it("rejects a damaged link", () => {
    expect(decodeEInvoiceCopy("zbroken")).toBeNull();
  });
  it("knows when a bill has an IRN", () => {
    expect(hasIrn(bill)).toBe(true);
    expect(hasIrn({ einvoice: undefined })).toBe(false);
  });
});
