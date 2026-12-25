import type { DynamicRecord } from "./fields";

export type RecordStatus = "Active" | "Inactive";

export interface Item extends DynamicRecord {
  id: string;
  name: string;
  code: string;
  barcode: string;
  description: string;
  category: string;
  purchasePrice: number;
  salesPrice: number;
  mrp: number;
  discount: number;
  hsn: string;
  gstRate: number;
  taxType: string;
  unit: string;
  openingStock: number;
  /** Cost per unit of the opening stock (purchase cost, not selling price). */
  openingRate?: number;
  minStock: number;
  warehouse: string;
  status: RecordStatus;
  createdAt: string;
}

/** Debtor = sales party, Creditor = purchase party, Both = buys from and sells to us. */
export type PartyType = "Debtor" | "Creditor" | "Both";

export interface Party extends DynamicRecord {
  id: string;
  name: string;
  type: PartyType;
  contactPerson: string;
  mobile: string;
  altMobile: string;
  email: string;
  gstin: string;
  pan: string;
  address1: string;
  address2: string;
  streetNo: string;
  area: string;
  city: string;
  district: string;
  state: string;
  country: string;
  pin: string;
  /** Positive = party owes us (receivable); negative = we owe party (payable). */
  openingBalance: number;
  creditLimit: number;
  creditDays: number;
  paymentTerms: string;
  notes: string;
  remarks: string;
  status: RecordStatus;
  createdAt: string;
}

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  decimals: number;
}

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface TaxRate {
  id: string;
  name: string;
  rate: number;
  description: string;
}

export interface HsnCode {
  id: string;
  code: string;
  description: string;
  rate: number;
}

export interface StockAdjustment {
  id: string;
  itemId: string;
  date: string;
  /** Positive adds stock, negative removes stock. */
  quantity: number;
  reason: string;
}

export type ItemInput = import("./fields").Without<Item, "id" | "createdAt">;
export type PartyInput = import("./fields").Without<Party, "id" | "createdAt">;
