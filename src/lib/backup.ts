/**
 * Backup & restore of everything BillBook stores in this browser (Utility → Backup / Restore).
 * The file is plain JSON so it can be kept anywhere; restoring replaces the current data.
 */
const PREFIX = "billbook-";
const SKIP = new Set(["billbook-data-epoch"]);
export const LAST_BACKUP_KEY = "billbook-last-backup";

export interface BackupFile {
  app: "BillBook";
  format: 1;
  createdAt: string;
  company: string;
  data: Record<string, string>;
}

export function lastBackupAt(): string | null {
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function createBackup(): BackupFile {
  const ls = window.localStorage;
  const data: Record<string, string> = {};
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith(PREFIX) && !SKIP.has(k) && k !== LAST_BACKUP_KEY) data[k] = ls.getItem(k) ?? "";
  }
  let company = "";
  try {
    company = JSON.parse(data["billbook-settings"] ?? "{}")?.state?.general?.companyName ?? "";
  } catch {
    /* ignore */
  }
  return { app: "BillBook", format: 1, createdAt: new Date().toISOString(), company, data };
}

/** Downloads the backup file and remembers when it was taken. */
export function downloadBackup() {
  const backup = createBackup();
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = backup.createdAt.slice(0, 16).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `BillBook-backup-${(backup.company || "company").replace(/[^\w]+/g, "_")}-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  window.localStorage.setItem(LAST_BACKUP_KEY, backup.createdAt);
  window.dispatchEvent(new Event("billbook-backup"));
  return backup;
}

/** Validates a backup file; throws a readable error when it is not one. */
export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("The file is not a BillBook backup (invalid JSON).");
  }
  const b = json as Partial<BackupFile>;
  if (b?.app !== "BillBook" || typeof b.data !== "object" || !b.data) throw new Error("The file is not a BillBook backup.");
  if (!Object.keys(b.data).some((k) => k.startsWith(PREFIX))) throw new Error("The backup contains no BillBook data.");
  return b as BackupFile;
}

/** Replaces all data with the backup and reloads the application. */
export function restoreBackup(b: BackupFile) {
  const ls = window.localStorage;
  for (let i = ls.length - 1; i >= 0; i--) {
    const k = ls.key(i);
    if (k && k.startsWith(PREFIX) && !SKIP.has(k) && k !== "billbook-theme") ls.removeItem(k);
  }
  for (const [k, v] of Object.entries(b.data)) if (k.startsWith(PREFIX) && !SKIP.has(k)) ls.setItem(k, v);
  window.location.replace("/dashboard");
}
