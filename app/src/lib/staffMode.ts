// AREDL's "STAFF MODE" switch in the account menu: with it off, the pages look to the staff the way everybody else sees them.
import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "./auth";

const KEY = "tml-staff-mode", watching = new Set<() => void>();
let on = true;
try { on = localStorage.getItem(KEY) !== "0"; } catch { /* stays on */ }
const watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
export function setStaffMode(v: boolean) { on = v; try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* not saved */ } watching.forEach((f) => f()); }
export const useStaffMode = () => useSyncExternalStore(watch, () => on, () => true);

/** AREDL's hasScope for the site's own pages: may this person use that staff tool here? Without a name: is this one of the staff at all? */
export function usePageScope() {
  const A = useAuth(), mode = useStaffMode();
  return useMemo(() => (scope?: string) => mode && A.isStaff && (!scope || A.isAdmin || A.perms.includes(scope)), [mode, A.isStaff, A.isAdmin, A.perms]);
}
