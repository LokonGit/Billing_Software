/** Short unique id for client-side records (replaced by server ids once a backend exists). */
export function uid(prefix = ""): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}${prefix ? "_" : ""}${time}${rand}`;
}

/** Converts a label to a camelCase field key. */
export function toFieldKey(label: string): string {
  const words = label.replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const key = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join("");
  return /^[0-9]/.test(key) ? `f${key}` : key;
}
