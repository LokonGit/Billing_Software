"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, BarChart3, Building2, Database, FileText, HardDrive, Mail, MapPin, Package, Pencil, Phone, Power, Receipt, Settings, ShoppingCart, Users } from "lucide-react";
import type { Client } from "@/types";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ChartCard, ChartTooltip } from "@/components/common/ChartCard";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { PLAN_PRICES } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { useChartTheme } from "@/hooks/useChartTheme";
import { useClientStore } from "@/lib/store/useClientStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { lastMonths, monthLabel, relativeTime } from "@/utils/date";
import { formatCurrency, formatDate, formatNumber, initials } from "@/utils/format";
import { ClientFormModal } from "./ClientFormModal";

/** Tenant profile: subscription, usage statistics and links into its isolated modules. */
export function ClientDetails({ client }: { client: Client }) {
  const router = useRouter();
  const toast = useToast();
  const t = useChartTheme();
  const toggleStatus = useClientStore((s) => s.toggleStatus);
  const setTenant = useSettingsStore((s) => s.setActiveTenant);
  const [editOpen, setEditOpen] = useState(false);
  const months = lastMonths(6);
  const usageData = client.usage.monthlyInvoices.map((v, i) => ({ label: monthLabel(months[i]), invoices: v }));
  const storagePct = (client.usage.storageMb / client.usage.storageLimitMb) * 100;

  const modules = [
    { label: "Item Master", value: `${formatNumber(client.usage.items)} items`, icon: Package, href: "/masters/items" },
    { label: "Party Master", value: `${formatNumber(client.usage.parties)} parties`, icon: Users, href: "/masters/parties" },
    { label: "Sales Bills", value: `${formatNumber(Math.round(client.usage.bills * 0.68))} invoices`, icon: Receipt, href: "/bills/sales" },
    { label: "Purchase Bills", value: `${formatNumber(Math.round(client.usage.bills * 0.32))} bills`, icon: ShoppingCart, href: "/bills/purchase" },
    { label: "Reports", value: "6 report types", icon: BarChart3, href: "/reports" },
    { label: "Settings", value: "Own fields & taxes", icon: Settings, href: "/settings" },
  ];

  const openWorkspace = (href: string) => {
    setTenant(client.id);
    router.push(href);
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-lg font-semibold text-primary-fg">{initials(client.company)}</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{client.company}</h2>
                <StatusBadge status={client.status} />
                <StatusBadge status={client.plan} />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-fg-muted">
                <span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />{client.name}</span>
                <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{client.email}</span>
                <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{client.phone}</span>
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{client.city}, {client.state}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => { toggleStatus(client.id); toast.success(`Client ${client.status === "Active" ? "deactivated" : "activated"}`); }}>
              <Power /> {client.status === "Active" ? "Deactivate" : "Activate"}
            </Button>
            <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil /> Edit</Button>
            <Button onClick={() => openWorkspace("/dashboard")}>Open Workspace <ArrowRight /></Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Bills Created" value={formatNumber(client.usage.bills)} icon={<FileText />} />
        <StatCard label="Users" value={formatNumber(client.usage.users)} icon={<Users />} tone="info" />
        <StatCard label="Items / Parties" value={`${formatNumber(client.usage.items)} / ${formatNumber(client.usage.parties)}`} icon={<Database />} tone="success" />
        <StatCard label="Storage Used" value={`${(client.usage.storageMb / 1024).toFixed(1)} GB`} icon={<HardDrive />} tone={storagePct > 80 ? "danger" : "warning"} hint={`${storagePct.toFixed(0)}% of ${(client.usage.storageLimitMb / 1024).toFixed(0)} GB`} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartCard title="Invoice Volume" description="Invoices created per month (last 6 months)" className="xl:col-span-2">
          <ResponsiveContainer>
            <BarChart data={usageData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={t.grid} />
              <XAxis dataKey="label" stroke={t.axis} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={t.axis} fontSize={11} tickLine={false} axisLine={false} width={40} />
              <Tooltip content={<ChartTooltip format={(v) => `${v} invoices`} />} cursor={{ fill: t.grid, opacity: 0.6 }} />
              <Bar dataKey="invoices" name="Invoices" fill={t.series[0]} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <Card>
          <CardHeader title="Subscription" />
          <CardBody className="space-y-4 text-[13px]">
            {[
              ["Plan", <StatusBadge key="p" status={client.plan} />],
              ["Monthly fee", formatCurrency(PLAN_PRICES[client.plan], { decimals: 0 })],
              ["Registered on", formatDate(client.registeredAt)],
              ["Last active", relativeTime(client.lastActive)],
              ["GSTIN", client.gstin || "—"],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-center justify-between gap-4">
                <span className="text-fg-muted">{k}</span>
                <span className="font-medium text-fg">{v}</span>
              </div>
            ))}
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-fg-muted">
                <span>Storage</span>
                <span>{formatNumber(client.usage.storageMb)} / {formatNumber(client.usage.storageLimitMb)} MB</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-sunken">
                <div className={storagePct > 80 ? "h-full rounded-full bg-red-500" : "h-full rounded-full bg-primary"} style={{ width: `${Math.min(storagePct, 100)}%` }} />
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Tenant Workspace" description="Every client has an isolated set of masters, bills, reports and settings." />
        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map(({ label, value, icon: Icon, href }) => (
            <button key={label} onClick={() => openWorkspace(href)} className="group flex items-center gap-3 rounded-lg border border-border p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/40">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-sunken text-fg-muted group-hover:text-primary"><Icon className="h-4 w-4" /></span>
              <span className="flex-1">
                <span className="block text-[13px] font-medium">{label}</span>
                <span className="block text-xs text-fg-subtle">{value}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </Card>
      <p className="text-center text-xs text-fg-subtle">
        <Link href="/clients" className="hover:text-fg">← Back to all clients</Link>
      </p>
      <ClientFormModal open={editOpen} onClose={() => setEditOpen(false)} client={client} />
    </div>
  );
}
