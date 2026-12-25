/**
 * Storage housekeeping that runs outside the stores.
 *
 * - `isLegacyInstall`: a browser that holds bills from the pre-accounting version keeps them; the
 *   accounting stores then start empty instead of guessing.
 * - `dataEpochScript`: inline script (runs before the app loads) that performs a one-time clean-up
 *   when the data format epoch changes. Epoch "fresh-1" removes the bundled demo data that earlier
 *   builds stored in this browser, so the application starts with zero business data.
 * - `eraseAllData`: Settings → Company → "Erase all data".
 */
let cached: boolean | undefined;

/** localStorage keys that hold preferences, not business data – kept by the clean-up. */
const KEEP = ["billbook-theme", "billbook-shortcuts"];
export const DATA_EPOCH_KEY = "billbook-data-epoch";
export const DATA_EPOCH = "fresh-1";

export function isLegacyInstall(): boolean {
  if (cached !== undefined) return cached;
  if (typeof window === "undefined") return false;
  try {
    const ls = window.localStorage;
    cached = ls.getItem("billbook-bills") !== null && ls.getItem("billbook-vouchers") === null && ls.getItem("billbook-accounts") === null;
  } catch {
    cached = false;
  }
  return cached;
}

export const dataEpochScript = `(function(){try{var ls=localStorage;if(ls.getItem('${DATA_EPOCH_KEY}')==='${DATA_EPOCH}')return;var keep=${JSON.stringify(KEEP)};for(var i=ls.length-1;i>=0;i--){var k=ls.key(i);if(k&&k.indexOf('billbook-')===0&&keep.indexOf(k)<0)ls.removeItem(k);}ls.setItem('${DATA_EPOCH_KEY}','${DATA_EPOCH}');}catch(e){}})();`;

/** Removes every company record and setting from this browser (preferences such as theme and shortcuts stay) and reloads. */
export function eraseAllData() {
  const ls = window.localStorage;
  for (let i = ls.length - 1; i >= 0; i--) {
    const k = ls.key(i);
    if (k && k.startsWith("billbook-") && !KEEP.includes(k) && k !== DATA_EPOCH_KEY) ls.removeItem(k);
  }
  window.sessionStorage.clear();
  window.location.replace("/login");
}
