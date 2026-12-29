// AREDL's display settings (Settings > Display), kept in this browser. Whatever uses one follows it right away.
import { useSyncExternalStore } from "react";

const KEYS = { thumbnails_enabled: "tml-thumbs", record_details_enabled: "tml-recdetails", points_compact_enabled: "tml-compact" } as const;
export type Settings = Record<keyof typeof KEYS, boolean>;
const DEF: Settings = { thumbnails_enabled: true, record_details_enabled: true, points_compact_enabled: true };
const watching = new Set<() => void>(), watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
let now: Settings | null = null;
const read = (): Settings => (now ??= Object.fromEntries(Object.entries(KEYS).map(([k, key]) => { try { return [k, localStorage.getItem(key) !== "0"]; } catch { return [k, true]; } })) as Settings);

export const useSettings = () => useSyncExternalStore(watch, read, () => DEF);
export function saveSetting(k: keyof Settings, v: boolean) {
  now = { ...read(), [k]: v };
  try { localStorage.setItem(KEYS[k], v ? "1" : "0"); } catch { /* not saved */ }
  watching.forEach((f) => f());
}
