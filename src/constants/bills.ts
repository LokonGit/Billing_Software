import type { BillType, BillTypeMeta } from "@/types";

export const BILL_TYPES: Record<BillType, BillTypeMeta> = {
  sales: {
    type: "sales", label: "Sales Bill", plural: "Sales Bills", short: "Sales", partyLabel: "Debtor", partyRole: "Debtor",
    priceField: "salesPrice", headerModule: "salesBill", itemsModule: "salesItems", stockEffect: -1, direction: "receivable",
  },
  purchase: {
    type: "purchase", label: "Purchase Bill", plural: "Purchase Bills", short: "Purchase", partyLabel: "Creditor", partyRole: "Creditor",
    priceField: "purchasePrice", headerModule: "purchaseBill", itemsModule: "purchaseItems", stockEffect: 1, direction: "payable",
  },
  "sales-return": {
    type: "sales-return", label: "Credit Note (Sales Return)", plural: "Credit Notes (Sales Returns)", short: "Credit Note", partyLabel: "Debtor", partyRole: "Debtor",
    priceField: "salesPrice", headerModule: "salesBill", itemsModule: "salesItems", stockEffect: 1, direction: "payable",
  },
  "purchase-return": {
    type: "purchase-return", label: "Debit Note (Purchase Return)", plural: "Debit Notes (Purchase Returns)", short: "Debit Note", partyLabel: "Creditor", partyRole: "Creditor",
    priceField: "purchasePrice", headerModule: "purchaseBill", itemsModule: "purchaseItems", stockEffect: -1, direction: "receivable",
  },
};

export const BILL_TYPE_LIST = Object.values(BILL_TYPES);

export function isBillType(value: string): value is BillType {
  return value in BILL_TYPES;
}

/** Header keys stored as typed Bill properties – anything else goes to `bill.extra`. */
export const SYSTEM_HEADER_KEYS = [
  "number", "date", "dueDate", "partyId", "partyName", "partyGstin", "partyPhone", "billingAddress",
  "shippingAddress", "state", "pin", "placeOfSupply", "supplierInvoiceNo", "referenceNo",
] as const;

/** Line keys that are typed BillLine properties. */
export const SYSTEM_LINE_KEYS = ["itemId", "itemName", "itemCode", "description", "hsn", "qty", "unit", "rate", "discountPct", "discountAmt", "gstRate"];
