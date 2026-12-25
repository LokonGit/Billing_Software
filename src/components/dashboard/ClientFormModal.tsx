"use client";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Client } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { FormInput, FormSelect } from "@/components/common/FormField";
import { INDIAN_STATES, PLANS } from "@/constants/options";
import { useClientStore } from "@/lib/store/useClientStore";
import { useToast } from "@/context/ToastContext";
import { todayISO } from "@/utils/date";

const schema = z.object({
  company: z.string().trim().min(2, "Company name is required"),
  name: z.string().trim().min(2, "Contact name is required"),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile"),
  gstin: z.string().trim().toUpperCase().refine((v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "Invalid GSTIN"),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().min(1, "Select a state"),
  plan: z.enum(["Starter", "Growth", "Professional", "Enterprise"]),
  status: z.enum(["Active", "Inactive"]),
  registeredAt: z.string().min(1, "Registration date is required"),
});
type Values = z.infer<typeof schema>;

export function ClientFormModal({ open, onClose, client }: { open: boolean; onClose: () => void; client?: Client | null }) {
  const addClient = useClientStore((s) => s.addClient);
  const updateClient = useClientStore((s) => s.updateClient);
  const toast = useToast();
  const { register, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!open) return;
    reset(
      client
        ? { company: client.company, name: client.name, email: client.email, phone: client.phone, gstin: client.gstin, city: client.city, state: client.state, plan: client.plan, status: client.status, registeredAt: client.registeredAt }
        : { company: "", name: "", email: "", phone: "", gstin: "", city: "", state: "", plan: "Growth", status: "Active", registeredAt: todayISO() },
    );
  }, [open, client, reset]);

  const onSubmit = (v: Values) => {
    if (client) {
      updateClient(client.id, v);
      toast.success("Client updated", v.company);
    } else {
      addClient(v);
      toast.success("Client registered", `${v.company} is now on the ${v.plan} plan.`);
    }
    onClose();
  };
  const e = formState.errors;

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      size="lg"
      title={client ? "Edit Client" : "Add New Client"}
      description="Each client is an isolated workspace with its own masters, bills, reports and settings."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="client-form">{client ? "Save Changes" : "Create Client"}</Button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput label="Company / Business Name" required {...register("company")} error={e.company?.message} wrapperClassName="sm:col-span-2" placeholder="e.g. Sharma Book Depot" />
        <FormInput label="Contact Person" required {...register("name")} error={e.name?.message} />
        <FormInput label="Email" type="email" required {...register("email")} error={e.email?.message} />
        <FormInput label="Phone" required {...register("phone")} error={e.phone?.message} placeholder="10-digit mobile" />
        <FormInput label="GSTIN" {...register("gstin")} error={e.gstin?.message} placeholder="Optional" />
        <FormInput label="City" required {...register("city")} error={e.city?.message} />
        <FormSelect label="State" required {...register("state")} error={e.state?.message} options={INDIAN_STATES} placeholder="Select state" />
        <FormSelect label="Subscription Plan" required {...register("plan")} options={PLANS} />
        <FormSelect label="Account Status" required {...register("status")} options={["Active", "Inactive"]} />
        <FormInput label="Registration Date" type="date" required {...register("registeredAt")} error={e.registeredAt?.message} />
      </form>
    </CustomModal>
  );
}
