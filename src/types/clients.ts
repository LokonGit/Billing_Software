export type SubscriptionPlan = "Starter" | "Growth" | "Professional" | "Enterprise";
export type ClientStatus = "Active" | "Inactive";

export interface ClientUsage {
  bills: number;
  items: number;
  parties: number;
  users: number;
  storageMb: number;
  storageLimitMb: number;
  monthlyInvoices: number[];
}

/** A tenant – one business using BillBook. */
export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  gstin: string;
  city: string;
  state: string;
  plan: SubscriptionPlan;
  status: ClientStatus;
  registeredAt: string;
  lastActive: string;
  usage: ClientUsage;
}

export type ActivityKind = "client" | "bill" | "item" | "party" | "payment" | "settings" | "system";

export interface Activity {
  id: string;
  kind: ActivityKind;
  message: string;
  user: string;
  at: string;
}
