"use client";
import { useEffect, useState } from "react";
import { MoreHorizontal, Pencil, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import type { AppUser, PermissionAction, PermissionMatrix, Role } from "@/types";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { CustomModal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { Checkbox } from "@/components/ui/Toggle";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FormInput, FormSelect } from "@/components/common/FormField";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useToast } from "@/context/ToastContext";
import { PERMISSION_MODULES } from "@/constants/defaults";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { relativeTime } from "@/utils/date";
import { initials } from "@/utils/format";
import { uid } from "@/utils/id";

const ROLES: Role[] = ["Admin", "Manager", "Accountant", "Staff"];
const ACTIONS: PermissionAction[] = ["view", "create", "edit", "delete", "export"];
const ROLE_DESC: Record<Role, string> = {
  Admin: "Full access to every module, settings and clients.",
  Manager: "Manages billing, masters and reports; read-only settings.",
  Accountant: "Bills, payments and reports; read-only masters.",
  Staff: "Creates sales bills and looks up items and parties.",
};

/** Users list and role-based permission matrix (frontend only – enforced by the backend later). */
export function UserPermissions() {
  const users = useSettingsStore((s) => s.users);
  const currentId = useSettingsStore((s) => s.auth.userId);
  const permissions = useSettingsStore((s) => s.permissions);
  const setPermissions = useSettingsStore((s) => s.setPermissions);
  const upsertUser = useSettingsStore((s) => s.upsertUser);
  const removeUser = useSettingsStore((s) => s.removeUser);
  const toast = useToast();
  const [role, setRole] = useState<Role>("Manager");
  const [matrix, setMatrix] = useState<PermissionMatrix>(permissions);
  const [editing, setEditing] = useState<Partial<AppUser> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<AppUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  useEffect(() => setMatrix(permissions), [permissions]);
  const dirty = JSON.stringify(matrix) !== JSON.stringify(permissions);

  const toggle = (module: string, action: PermissionAction, on: boolean) => {
    setMatrix((m) => {
      let list = new Set(m[role][module] ?? []);
      if (on) { list.add(action); if (action !== "view") list.add("view"); }
      else { list.delete(action); if (action === "view") list = new Set(); }
      return { ...m, [role]: { ...m[role], [module]: ACTIONS.filter((a) => list.has(a)) } };
    });
  };

  const saveUser = () => {
    if (!editing) return;
    const e: Record<string, string> = {};
    if (!editing.name?.trim()) e.name = "Name is required";
    else if (users.some((u) => u.name.toLowerCase() === editing.name!.trim().toLowerCase() && u.id !== editing.id)) e.name = "A user with this name already exists";
    if (!editing.email?.trim()) e.email = "Enter an email or login id";
    else if (users.some((u) => u.email.toLowerCase() === editing.email!.trim().toLowerCase() && u.id !== editing.id)) e.email = "Already used by another user";
    const existing = users.find((u) => u.id === editing.id);
    if (!existing && !newPassword) e.password = "Set a password for the new user";
    if (newPassword && newPassword.length < 4) e.password = "At least 4 characters";
    if (newPassword !== confirmPassword) e.confirm = "Passwords do not match";
    setErrors(e);
    if (Object.keys(e).length) return;
    upsertUser({
      id: editing.id ?? uid("usr"), name: editing.name!.trim(), email: editing.email!.trim(), role: editing.role ?? "Staff", status: editing.status ?? "Active",
      lastLogin: editing.lastLogin ?? "", password: newPassword || existing?.password,
    });
    toast.success(editing.id ? "User updated" : "User created", newPassword ? "Password set." : editing.email);
    setEditing(null);
  };

  const columns: Column<AppUser>[] = [
    {
      key: "name", header: "User", sortValue: (u) => u.name,
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{initials(u.name)}</span>
          <span>
            <span className="block font-medium">{u.name} {u.id === currentId && <span className="text-xs font-normal text-fg-subtle">(you)</span>}</span>
            <span className="block text-xs text-fg-subtle">{u.email}</span>
          </span>
        </div>
      ),
    },
    { key: "role", header: "Role", sortValue: (u) => ROLES.indexOf(u.role), render: (u) => <span className="inline-flex items-center gap-1.5">{u.role === "Admin" && <ShieldCheck className="h-3.5 w-3.5 text-primary" />}{u.role}</span> },
    { key: "status", header: "Status", sortValue: (u) => u.status, render: (u) => <StatusBadge status={u.status} /> },
    { key: "lastLogin", header: "Last Login", sortValue: (u) => u.lastLogin, render: (u) => <span className="text-fg-muted">{u.lastLogin ? relativeTime(u.lastLogin) : "Never"}</span> },
    {
      key: "actions", header: "", align: "right",
      render: (u) => (
        <Dropdown
          trigger={() => <Button variant="ghost" size="icon-sm" aria-label="User actions"><MoreHorizontal /></Button>}
          items={[
            { label: "Edit / change password", icon: <Pencil />, onClick: () => { setErrors({}); setNewPassword(""); setConfirmPassword(""); setEditing(u); } },
            { label: u.status === "Disabled" ? "Enable" : "Disable", disabled: u.id === currentId, onClick: () => upsertUser({ ...u, status: u.status === "Disabled" ? "Active" : "Disabled" }) },
            { divider: true, label: "" },
            { label: "Remove", icon: <Trash2 />, danger: true, disabled: u.id === currentId, onClick: () => setDeleting(u) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h3 className="text-[13px] font-bold">Users</h3>
            <p className="text-[11px] text-fg-muted">{users.length} members · invitations are simulated in this phase</p>
          </div>
          <Button onClick={() => { setErrors({}); setNewPassword(""); setConfirmPassword(""); setEditing({ role: "Staff", status: "Active" }); }}><UserPlus /> New User</Button>
        </div>
        <DataTable columns={columns} data={users} rowKey={(u) => u.id} paginate={false} />
      </div>

      <div className="card">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-[13px] font-bold">Role Permissions</h3>
            <p className="text-[11px] text-fg-muted">{ROLE_DESC[role]}</p>
          </div>
          <Tabs value={role} onChange={setRole} items={ROLES.map((r) => ({ value: r, label: r, count: users.filter((u) => u.role === r).length }))} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="border-b border-border bg-surface-muted">
              <tr>
                <th className="th">Module</th>
                {ACTIONS.map((a) => <th key={a} className="th text-center capitalize">{a}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PERMISSION_MODULES.map((m) => (
                <tr key={m} className="hover:bg-surface-muted">
                  <td className="td font-medium">{m}</td>
                  {ACTIONS.map((a) => (
                    <td key={a} className="td">
                      <div className="flex justify-center">
                        <Checkbox checked={(matrix[role][m] ?? []).includes(a)} disabled={role === "Admin"} onChange={(on) => toggle(m, a, on)} />
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-muted px-5 py-3">
          <p className="text-xs text-fg-subtle">{role === "Admin" ? "Admin always has full access." : "Granting any action also grants View."}</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!dirty} onClick={() => setMatrix(permissions)}>Discard</Button>
            <Button disabled={!dirty} onClick={() => { setPermissions(matrix); toast.success("Permissions saved", `${role} role updated`); }}>Save Permissions</Button>
          </div>
        </div>
      </div>

      <CustomModal open={Boolean(editing)} onClose={() => setEditing(null)} size="sm" title={editing?.id ? "Edit User / Change Password" : "New User"} footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={saveUser}>Save</Button></>}>
        <div className="space-y-4">
          <FormInput label="Full Name" required value={editing?.name ?? ""} error={errors.name} onChange={(e) => setEditing((u) => ({ ...u, name: e.target.value }))} />
          <FormInput label="Email / Login ID" required value={editing?.email ?? ""} error={errors.email} onChange={(e) => setEditing((u) => ({ ...u, email: e.target.value }))} hint="Users sign in with their name or this ID." />
          <FormInput label={editing?.id ? "New Password" : "Password"} type="password" autoComplete="new-password" value={newPassword} error={errors.password} onChange={(e) => setNewPassword(e.target.value)} hint={editing?.id ? "Leave blank to keep the current password." : undefined} />
          <FormInput label="Confirm Password" type="password" autoComplete="new-password" value={confirmPassword} error={errors.confirm} onChange={(e) => setConfirmPassword(e.target.value)} />
          <FormSelect label="Role" options={ROLES} value={editing?.role ?? "Staff"} disabled={editing?.id === currentId} onChange={(e) => setEditing((u) => ({ ...u, role: e.target.value as Role }))} hint={ROLE_DESC[(editing?.role ?? "Staff") as Role]} />
        </div>
      </CustomModal>
      <ConfirmationDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => { if (deleting) { removeUser(deleting.id); toast.success("User removed", deleting.name); } }} title="Remove user?" message={<><b>{deleting?.name}</b> will lose access immediately.</>} confirmLabel="Remove" />
    </div>
  );
}
