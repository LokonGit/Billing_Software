import { describe, expect, it } from "vitest";
import { resolveConsignee } from "@/lib/billing";
import { stateCode } from "@/constants/options";

const base = { partyName: "Alpha Retail", partyGstin: "27AAAAA0000A1Z5", billingAddress: "Pune", shippingAddress: "Pune", state: "Maharashtra" };

describe("consignee on a bill", () => {
  it("defaults to the billed party", () => {
    expect(resolveConsignee(base)).toEqual({ same: true, name: "Alpha Retail", address: "Pune", gstin: "27AAAAA0000A1Z5", state: "Maharashtra" });
  });
  it("uses the details typed on the bill when not the same", () => {
    const c = resolveConsignee({ ...base, consigneeSame: false, consignee: { name: "Beta", address: "Bengaluru", gstin: "", state: "Karnataka" } });
    expect(c).toMatchObject({ same: false, name: "Beta", state: "Karnataka" });
  });
  it("keeps an older bill's different shipping address as the consignee", () => {
    expect(resolveConsignee({ ...base, shippingAddress: "Warehouse, Nashik" })).toMatchObject({ same: false, name: "Alpha Retail", address: "Warehouse, Nashik" });
  });
  it("knows GST state codes", () => {
    expect(stateCode("Maharashtra")).toBe("27");
    expect(stateCode("Karnataka")).toBe("29");
    expect(stateCode("")).toBe("");
  });
});
