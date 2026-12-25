"use client";
import type { ReactNode } from "react";
import type { BillConsignee, BillTypeMeta, DynamicRecord, FieldConfig, FieldValue, Party } from "@/types";
import { DynamicFieldInput } from "@/components/common/DynamicFieldInput";
import { FieldWrapper } from "@/components/common/FormField";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Toggle";
import { INDIAN_STATES, stateCode } from "@/constants/options";
import { useFieldOptions } from "@/hooks/useFieldOptions";
import { resolveOptions } from "@/lib/dynamicFields";
import { PartySelector } from "./PartySelector";

/** Header keys edited in these panels – hidden from the general Bill Information block. */
export const PANEL_HEADER_KEYS = ["number", "date", "partyName", "billingAddress", "partyGstin", "state", "placeOfSupply", "shippingAddress"];

export interface TransportState {
  reverseCharge: boolean;
  lrNo: string;
  lrDate: string;
}

export interface ConsigneeState {
  same: boolean;
  consignee: BillConsignee;
}

export const EMPTY_CONSIGNEE: BillConsignee = { name: "", address: "", gstin: "", state: "" };

function Panel({ title, children, right, testId }: { title: string; children: ReactNode; right?: ReactNode; testId?: string }) {
  return (
    <section className="flex min-w-0 flex-col border border-border-strong/60 bg-surface" data-testid={testId}>
      <div className="flex h-[26px] items-center justify-between gap-2 border-b border-border-strong/50 bg-cream-strip px-2">
        <h4 className="text-[12px] font-bold text-th">{title}</h4>
        {right}
      </div>
      <div className="grid flex-1 grid-cols-1 gap-x-3 gap-y-2 p-2 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Read-only value shown like a field (state code, company state). */
function Fixed({ value, id }: { value: string; id?: string }) {
  return <Input id={id} value={value} readOnly tabIndex={-1} className="bg-surface-muted text-fg-muted" />;
}

/**
 * Sales bill entry: Bill Details | Transport Details, then Details of Receiver (Billed To) | Details of Consignee.
 * Consignee details belong to this bill only – they are never added to the party master.
 */
export function BillPartyPanels({
  meta, fields, values, errors, onChange, onPartySelect, readOnly, companyState, transport, onTransport, consignee, onConsignee,
}: {
  meta: BillTypeMeta;
  fields: FieldConfig[];
  values: DynamicRecord;
  errors: Record<string, string>;
  onChange: (key: string, value: FieldValue) => void;
  onPartySelect: (p: Party) => void;
  readOnly?: boolean;
  companyState: string;
  transport: TransportState;
  onTransport: (t: TransportState) => void;
  consignee: ConsigneeState;
  onConsignee: (c: ConsigneeState) => void;
}) {
  const optionCtx = useFieldOptions();
  const cfg = (key: string) => fields.find((f) => f.key === key);
  const field = (key: string, label: string, opts: { wide?: boolean; id?: string } = {}) => {
    const f = cfg(key) ?? ({ id: key, key, label, type: "text" } as FieldConfig);
    return (
      <FieldWrapper label={label} required={f.required} error={errors[key]} className={opts.wide ? "sm:col-span-2" : undefined} htmlFor={opts.id ?? `bill-${key}`}>
        <DynamicFieldInput id={opts.id ?? `bill-${key}`} field={{ ...f, type: key === "billingAddress" ? "textarea" : f.type }} value={values[key]} options={resolveOptions(f, optionCtx)} onChange={(v) => onChange(key, v)} invalid={Boolean(errors[key])} disabled={readOnly} />
      </FieldWrapper>
    );
  };
  const docNo = meta.label.toLowerCase().includes("credit") ? "Credit Note No." : "Invoice Number";
  const docDate = meta.label.toLowerCase().includes("credit") ? "Credit Note Date" : "Invoice Date";

  const billed: BillConsignee = { name: String(values.partyName ?? ""), address: String(values.billingAddress ?? ""), gstin: String(values.partyGstin ?? ""), state: String(values.state ?? "") };
  const shown = consignee.same ? billed : consignee.consignee;
  const setC = (k: keyof BillConsignee, v: string) => onConsignee({ ...consignee, consignee: { ...consignee.consignee, [k]: v } });
  const cDisabled = readOnly || consignee.same;

  return (
    <div className="card space-y-2 p-2" data-testid="bill-party-panels">
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        <Panel title="Bill Details" testId="panel-bill-details">
          <FieldWrapper label="Reverse Charge" htmlFor="bill-reverseCharge">
            <Select id="bill-reverseCharge" value={transport.reverseCharge ? "Yes" : "No"} disabled={readOnly} options={["No", "Yes"]} onChange={(e) => onTransport({ ...transport, reverseCharge: e.target.value === "Yes" })} />
          </FieldWrapper>
          {field("number", docNo)}
          {field("date", docDate)}
          <FieldWrapper label="State"><Fixed value={companyState || "Set in Company settings"} /></FieldWrapper>
          <FieldWrapper label="State Code"><Fixed value={stateCode(companyState)} /></FieldWrapper>
        </Panel>
        <Panel title="Transport Details" testId="panel-transport">
          <FieldWrapper label="LR Number" htmlFor="bill-lrNo">
            <Input id="bill-lrNo" value={transport.lrNo} disabled={readOnly} onChange={(e) => onTransport({ ...transport, lrNo: e.target.value })} placeholder="Lorry receipt no." />
          </FieldWrapper>
          <FieldWrapper label="LR Date" htmlFor="bill-lrDate">
            <Input id="bill-lrDate" type="date" value={transport.lrDate} disabled={readOnly} onChange={(e) => onTransport({ ...transport, lrDate: e.target.value })} />
          </FieldWrapper>
          {field("placeOfSupply", "Place of Supply", { wide: true })}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        <Panel title="Details of Receiver (Billed To)" testId="panel-receiver">
          <FieldWrapper label="Name" required error={errors.partyName} className="sm:col-span-2">
            <PartySelector value={billed.name} role={meta.partyRole} onSelect={onPartySelect} invalid={Boolean(errors.partyName)} disabled={readOnly} />
          </FieldWrapper>
          {field("billingAddress", "Address", { wide: true })}
          {field("partyGstin", "GSTIN Number", { wide: true })}
          {field("state", "State")}
          <FieldWrapper label="State Code"><Fixed value={stateCode(billed.state)} /></FieldWrapper>
        </Panel>
        <Panel
          title="Details of Consignee"
          testId="panel-consignee"
          right={
            <span data-testid="consignee-same">
              <Checkbox
                checked={consignee.same}
                disabled={readOnly}
                label="Consignee Same as Billed Party"
                onChange={(v) => onConsignee({ same: v, consignee: v ? consignee.consignee : consignee.consignee.name || consignee.consignee.address ? consignee.consignee : { ...billed } })}
              />
            </span>
          }
        >
          <FieldWrapper label="Name" required={!consignee.same} error={errors.consigneeName} className="sm:col-span-2" htmlFor="consignee-name">
            <Input id="consignee-name" value={shown.name} disabled={cDisabled} invalid={Boolean(errors.consigneeName)} onChange={(e) => setC("name", e.target.value)} placeholder="Consignee name" />
          </FieldWrapper>
          <FieldWrapper label="Address" className="sm:col-span-2" htmlFor="consignee-address">
            <Textarea id="consignee-address" value={shown.address} disabled={cDisabled} rows={3} onChange={(e) => setC("address", e.target.value)} placeholder="Delivery address" />
          </FieldWrapper>
          <FieldWrapper label="GSTIN Number" className="sm:col-span-2" htmlFor="consignee-gstin">
            <Input id="consignee-gstin" value={shown.gstin} disabled={cDisabled} maxLength={15} onChange={(e) => setC("gstin", e.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="15-character GSTIN (optional)" className="font-mono" />
          </FieldWrapper>
          <FieldWrapper label="State" htmlFor="consignee-state">
            <Select id="consignee-state" value={shown.state} disabled={cDisabled} placeholder="Select state" options={INDIAN_STATES} onChange={(e) => setC("state", e.target.value)} />
          </FieldWrapper>
          <FieldWrapper label="State Code"><Fixed value={stateCode(shown.state)} /></FieldWrapper>
        </Panel>
      </div>
    </div>
  );
}
