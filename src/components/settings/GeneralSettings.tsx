"use client";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { FormInput, FormSelect, FormTextarea } from "@/components/common/FormField";
import { CURRENCIES, DATE_FORMATS, INDIAN_STATES } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { eraseAllData } from "@/lib/store/legacy";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { financialYear, todayISO } from "@/utils/date";
import { SettingsSection } from "./SettingsSection";

const schema = z.object({
  companyName: z.string().trim().min(2, "Company name is required"),
  address: z.string().trim().min(5, "Address is required"),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().min(1, "Select a state"),
  pin: z.string().trim().regex(/^[1-9][0-9]{5}$/, "PIN must be 6 digits").or(z.literal("")),
  phone: z.string().trim(),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")),
  website: z.string().trim().optional().or(z.literal("")),
  gstin: z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Invalid GSTIN (15 characters)").or(z.literal("")),
  currency: z.string(),
  dateFormat: z.string(),
  financialYearStart: z.enum(["April", "January"]),
});
type Values = z.infer<typeof schema>;

export function GeneralSettings() {
  const general = useSettingsStore((s) => s.general);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState(general.logo);
  const [confirmReset, setConfirmReset] = useState(false);
  const { register, handleSubmit, formState, watch, reset } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { ...general, website: general.website ?? "" } });
  const e = formState.errors;
  const fy = financialYear(todayISO(), watch("financialYearStart"));

  const onSubmit = (v: Values) => {
    updateGeneral({ ...v, website: v.website ?? "", logo });
    reset(v);
    toast.success("Settings saved", "Company details updated across invoices and reports.");
  };

  const [confirmText, setConfirmText] = useState("");

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <SettingsSection title="Company Profile" description="Appears on invoices, reports and the application header.">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-sm border border-dashed border-border-strong bg-surface-muted">
              <img src={logo || "/logo.svg"} alt="Company logo" className="h-full w-full object-contain p-1.5" />
            </span>
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}><ImagePlus /> Upload Logo</Button>
                {logo && <Button size="sm" variant="ghost" onClick={() => setLogo("")}><Trash2 /> Remove</Button>}
              </div>
              <p className="text-xs text-fg-subtle">PNG, JPG or SVG, up to 500 KB. Saved with the form.</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (!f) return;
                if (f.size > 500 * 1024) return toast.error("Logo too large", "Please choose an image under 500 KB.");
                const reader = new FileReader();
                reader.onload = () => setLogo(String(reader.result));
                reader.readAsDataURL(f);
              }}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput label="Company Name" required {...register("companyName")} error={e.companyName?.message} wrapperClassName="sm:col-span-2" />
            <FormTextarea label="Address" required rows={2} {...register("address")} error={e.address?.message} wrapperClassName="sm:col-span-2" />
            <FormInput label="City" required {...register("city")} error={e.city?.message} />
            <FormSelect label="State" required {...register("state")} options={INDIAN_STATES} error={e.state?.message} hint="Used to decide CGST/SGST vs IGST" />
            <FormInput label="PIN Code" {...register("pin")} error={e.pin?.message} />
            <FormInput label="GSTIN" {...register("gstin")} error={e.gstin?.message} hint="Leave blank if not registered under GST" />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Contact Details" description="Shown on printed documents and emails.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput label="Phone" {...register("phone")} error={e.phone?.message} />
          <FormInput label="Email" type="email" {...register("email")} error={e.email?.message} />
          <FormInput label="Website" {...register("website")} placeholder="www.example.com" />
        </div>
      </SettingsSection>

      <SettingsSection title="Localization" description="Currency, date format and financial year apply app-wide.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect label="Currency" {...register("currency")} options={CURRENCIES.map((c) => ({ value: c.code, label: c.label }))} />
          <FormSelect label="Date Format" {...register("dateFormat")} options={DATE_FORMATS} />
          <FormSelect label="Financial Year Starts" {...register("financialYearStart")} options={["April", "January"]} hint={`Current FY: ${fy.label}`} />
        </div>
      </SettingsSection>

      <div className="bar-tool sticky bottom-0 z-20 flex items-center justify-end gap-2 border border-border-strong/70 px-2 py-1.5 md:bottom-[22px]">
        <span className="mr-auto text-[11px] text-fg-muted">{formState.isDirty || logo !== general.logo ? "Unsaved changes" : "Company details are saved in this browser"}</span>
        <Button variant="secondary" onClick={() => { reset(general); setLogo(general.logo); }} disabled={!formState.isDirty && logo === general.logo}>Discard</Button>
        <Button type="submit">Save Changes</Button>
      </div>

      <SettingsSection title="Erase All Data" description="Start again from a blank installation: every party, item, bill, voucher, bank account, ledger and setting stored in this browser is deleted.">
        <div className="flex flex-col gap-3 border border-red-300 bg-red-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-red-900 dark:bg-red-950/30">
          <p className="text-[12px] text-fg-muted">Theme and keyboard shortcuts are kept. Export your reports first – this cannot be undone.</p>
          <Button variant="danger" onClick={() => { setConfirmText(""); setConfirmReset(true); }}><RotateCcw /> Erase All Data</Button>
        </div>
      </SettingsSection>
      <ConfirmationDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => { if (confirmText.trim().toUpperCase() === "ERASE") eraseAllData(); else toast.error("Type ERASE to confirm"); }}
        title="Erase all data?"
        message={
          <span className="block space-y-2">
            <span className="block">Everything stored for this company is deleted and you are signed out. Type <b>ERASE</b> to confirm.</span>
            <input autoFocus className="field-base" value={confirmText} onChange={(ev) => setConfirmText(ev.target.value)} placeholder="ERASE" aria-label="Type ERASE to confirm" />
          </span>
        }
        confirmLabel="Erase"
      />
    </form>
  );
}
