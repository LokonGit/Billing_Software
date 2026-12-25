import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Activity, ActivityKind } from "@/types";
import { uid } from "@/utils/id";

interface ActivityState {
  activities: Activity[];
  log: (kind: ActivityKind, message: string, user?: string) => void;
  reset: () => void;
}

export const useActivityStore = create<ActivityState>()(
  persist(
    (set) => ({
      activities: [],
      log: (kind, message, user = currentUserName()) =>
        set((s) => ({ activities: [{ id: uid("act"), kind, message, user, at: new Date().toISOString() }, ...s.activities].slice(0, 100) })),
      reset: () => set({ activities: [] }),
    }),
    { name: "billbook-activity", version: 1 },
  ),
);

/** Name of the signed-in user, read from the persisted settings without importing the settings store (avoids a cycle). */
function currentUserName(): string {
  try {
    const st = JSON.parse(window.localStorage.getItem("billbook-settings") ?? "{}")?.state;
    return st?.users?.find((u: { id: string; name: string }) => u.id === st?.auth?.userId)?.name ?? "Admin";
  } catch {
    return "Admin";
  }
}

export const logActivity = (kind: ActivityKind, message: string) => useActivityStore.getState().log(kind, message);
