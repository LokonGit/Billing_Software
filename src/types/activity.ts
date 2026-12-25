export type ActivityKind = "bill" | "item" | "party" | "payment" | "settings" | "system";

export interface Activity {
  id: string;
  kind: ActivityKind;
  message: string;
  user: string;
  at: string;
}
