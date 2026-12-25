"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { EInvoiceSettings as Settings } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Toggle";
import { FieldWrapper } from "@/components/common/FormField";
import { useToast } from "@/context/ToastContext";
import { EINVOICE_SERVICE_AVAILABLE, EINVOICE_SERVICE_NAME, qrBaseUrl } from "@/lib/einvoice";
import { DEFAULT_EINVOICE, useSettingsStore } from "@/lib/store/useSettingsStore";
import { SettingsSection } from "./SettingsSection";

/** Settings → E-Invoice: service connection (coming soon) and where the printed QR code points. */
export function EInvoiceSettings() {
  const toast = useToast();
  const saved = useSettingsStore((s) => s.einvoice ?? DEFAULT_EINVOICE);
  const update = useSettingsStore((s) => s.updateEInvoice);
  const gstin = useSettingsStore((s) => s.general.gstin);
  const [form, setForm] = useState<Settings>(saved);
  useEffect(() => setForm(saved), [saved]);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = useMemo(() => (origin ? `${qrBaseUrl(form)}/e-invoice` : ""), [form, origin]);
  const local = /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(link);

  const save = () => {
    update({ ...form, qrBaseUrl: form.qrBaseUrl.trim() });
    toast.success("E-invoice settings saved");
  };
  const footer = <><Button variant="secondary" disabled={!dirty} onClick={() => setForm(saved)}>Discard</Button><Button disabled={!dirty} onClick={save}>Save Changes</Button></>;

  return (
    <div className="space-y-6">
      <SettingsSection title="E-Invoice Service" description={`IRN generation for GST e-invoicing will be provided through the ${EINVOICE_SERVICE_NAME}.`} footer={footer}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-sm border border-border-strong/60 bg-cream px-2 py-1.5 text-[12px]">
            <b>Status:</b>
            {EINVOICE_SERVICE_AVAILABLE ? <span className="font-bold text-green-700">Connected</span> : <span className="font-bold text-amber-700">Coming soon – not connected yet</span>}
            <span className="text-fg-muted">· Until then, IRN, Ack No. and e-Way Bill details can be typed on each sales invoice and are printed with the QR code.</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FieldWrapper label="Seller GSTIN" hint={gstin ? "From Company settings" : undefined}>
              <Input value={gstin || ""} disabled placeholder="Set it in Utility → Settings → Company" />
            </FieldWrapper>
            <FieldWrapper label="Environment">
              <Select value={form.environment} options={[{ value: "sandbox", label: "Sandbox (testing)" }, { value: "production", label: "Production (live)" }]} onChange={(e) => set("environment", e.target.value as Settings["environment"])} />
            </FieldWrapper>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <Switch checked={form.enabled} onChange={(v) => set("enabled", v)} label="Use e-invoicing for sales invoices and credit notes" />
            <Switch checked={form.autoGenerate} onChange={(v) => set("autoGenerate", v)} label="Generate the IRN automatically when a sales invoice is saved (once the service is connected)" />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="QR Code on the Bill" description="Scanning the QR code printed on a bill opens its e-invoice copy. After the service returns the signed QR, the bill prints that instead.">
        <div className="space-y-3">
          <FieldWrapper label="Address of BillBook for the QR link" hint="Where this app is hosted, e.g. https://billbook.yourcompany.in. Leave blank to use the address open in this browser.">
            <Input value={form.qrBaseUrl} onChange={(e) => set("qrBaseUrl", e.target.value)} placeholder={origin || "https://billbook.yourcompany.in"} />
          </FieldWrapper>
          {link && (
            <p className="text-[11.5px]">
              QR codes open: <span className="font-mono">{link}</span>
              {local && <span className="mt-1 block font-bold text-amber-700">This is a local address – a phone can open it only on this computer&apos;s network. Enter the public or LAN address (e.g. http://192.168.1.10:3000) so the QR works on any phone.</span>}
            </p>
          )}
          <p className="text-[11px] text-fg-muted">
            Show or hide the QR code and e-invoice details, and choose their position and size, in{" "}
            <Link href="/settings/invoice" className="font-bold text-primary hover:underline">Invoice Designer → E-Invoice &amp; QR Code</Link>.
          </p>
        </div>
      </SettingsSection>
    </div>
  );
}
