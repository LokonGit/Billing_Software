"use client";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Settings, UserCircle2 } from "lucide-react";
import { Dropdown } from "@/components/ui/Dropdown";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

export function UserMenu() {
  const router = useRouter();
  const users = useSettingsStore((s) => s.users);
  const userId = useSettingsStore((s) => s.auth.userId);
  const logout = useSettingsStore((s) => s.logout);
  const user = users.find((u) => u.id === userId) ?? users[0];
  return (
    <Dropdown
      trigger={() => (
        <button className="flex h-[20px] items-center gap-1 rounded-sm px-1 text-[11px] font-bold uppercase text-linkred hover:bg-primary-soft" aria-label="User menu">
          <UserCircle2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{user?.name ?? "User"}</span>
        </button>
      )}
      header={
        <div className="panel-head mb-0.5 h-auto flex-col items-start gap-0 py-1">
          <p className="text-[12px] font-bold">{user?.name}</p>
          <p className="truncate text-[11px] font-normal opacity-80">{user?.role} · {user?.email}</p>
        </div>
      }
      className="w-56"
      items={[
        { label: "Users & Change Password", icon: <KeyRound />, onClick: () => router.push("/settings/users") },
        { label: "Settings", icon: <Settings />, onClick: () => router.push("/settings") },
        { divider: true, label: "" },
        { label: "Quit (Sign out)", icon: <LogOut />, danger: true, onClick: () => { logout(); router.push("/login"); } },
      ]}
    />
  );
}
