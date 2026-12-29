// Small things every page of the admin panel uses: AREDL's row buttons, "Reset filters", notices, and filters that stay in the address
// and are remembered for the next visit (its useSynchronizeStoreAndURL).
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useRouterState, type LinkProps, Link } from "@tanstack/react-router";
import { Copy, ExternalLink, Info, Trash } from "lucide-react";
import { cn } from "../../lib/cn";
import { useSetUrl, type Mode } from "../../lib/url";
import { Tip } from "../SettingsDialog";
import { DiscordIcon } from "../icons";
import { toast } from "../Toaster";
import { Button, type ButtonProps } from "../ui/button";

/** an icon button in a table row, with what it does when you point at it */
export function RowButton({ tip, icon: Icon, onClick, to, ...props }: Omit<ButtonProps, "onClick"> & { tip: string; icon: React.ComponentType<{ className?: string }>; onClick?: () => void; /** opens this page in a new tab */ to?: LinkProps }) {
  return (
    <Tip text={tip} side="top">
      <Button type="button" variant="ghost" aria-label={tip} {...props} className={cn("h-8 w-8 p-0", props.className)} onClick={(e) => { e.stopPropagation(); onClick?.(); }}>
        {to ? <Link {...to} target="_blank" aria-label={tip}><Icon className="h-5 w-5 m-auto" /></Link> : <Icon className="h-5 w-5 m-auto" />}
      </Button>
    </Tip>
  );
}
export const NewTabButton = ({ to, tip = "Open in new tab" }: { to: LinkProps; tip?: string }) => <RowButton tip={tip} icon={ExternalLink} to={to} />;
/** "[#1 Level - Player](link)", ready to paste in Discord */
export function CopyLinkButton({ label, path, done }: { label: string; path: string; done: string }) {
  return <RowButton tip="Copy formatted link" icon={Copy} onClick={() => { navigator.clipboard?.writeText("[" + label + "](" + window.location.origin + path + ")").then(() => toast(done), () => toast("Couldn't copy the link", true)); }} />;
}
export const ResetFilters = ({ onClick }: { onClick: () => void }) => (
  <Button type="button" className="mt-2" onClick={onClick} variant="destructive"><Trash className="w-4 h-4 mr-2" /><p>Reset filters</p></Button>
);
/** opens the player's profile in the Discord app */
export function DiscordLink({ id }: { id: string }) {
  return <Tip text={"Open discord profile (might not work depending on your OS or their privacy settings). Discord ID: " + id} side="top"><a href={"discord://-/users/" + id} aria-label="Open Discord profile"><DiscordIcon className="hover:text-secondary-light transition-colors" /></a></Tip>;
}
/** AREDL's boxes above a submission: blue for something to know, red for a problem */
export function Notice({ bad, className, children, action }: { bad?: boolean; className?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={cn("flex justify-between items-center gap-2 text-white mt-5 p-2 border-2 rounded-lg", bad ? "bg-destructive/30 border-destructive" : "bg-pending/30 border-pending", className)}>
      <div><Info className="inline size-6 mr-2" />{children}</div>
      {action}
    </div>
  );
}

type Dict = Record<string, unknown>;
/** The filters of a page: what is in the address, or what you used last time when there is nothing there. `set` puts them in the address
 *  (values that are like the default are left out) and goes back to page 1. */
export function useFilters<F extends Dict>(store: string, def: F): { filters: F; set: (p: Partial<F>) => void; reset: () => void; page: number; setPage: (n: number) => void } {
  const search = useRouterState({ select: (s) => s.location.search as Dict }), id = JSON.stringify(search), setUrl = useSetUrl();
  const filters = useMemo(() => { const o = { ...def } as Dict; for (const k of Object.keys(def)) if (search[k] !== undefined) o[k] = search[k]; return o as F; }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true), changed = (f: Dict) => Object.fromEntries(Object.keys(def).map((k) => [k, JSON.stringify(f[k]) === JSON.stringify(def[k]) ? undefined : f[k]]));
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!Object.keys(def).some((k) => search[k] !== undefined)) { try { const old = JSON.parse(localStorage.getItem(store) || "null")?.state?.filters; if (old && typeof old === "object" && Object.keys(old).some((k) => k in def)) { setUrl(changed({ ...def, ...old })); return; } } catch { /* nothing kept */ } }
    }
    try { localStorage.setItem(store, JSON.stringify({ state: { filters: Object.fromEntries(Object.entries(changed(filters)).filter(([, v]) => v !== undefined)) }, version: 1 })); } catch { /* ignore */ }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = Number(search.page) >= 1 ? Math.floor(Number(search.page)) : 1;
  return { filters, page, set: (p) => setUrl({ ...changed({ ...filters, ...p }), page: undefined }), reset: () => setUrl({ ...Object.fromEntries(Object.keys(def).map((k) => [k, undefined])), page: undefined }), setPage: (n) => setUrl({ page: n > 1 ? n : undefined }) };
}
/** one page of a list: what to show, and how many pages there are */
export function paged<T>(rows: T[], page: number, per: number): { rows: T[]; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per)), at = Math.min(page, pages);
  return { rows: rows.slice((at - 1) * per, at * per), pages, page: at };
}
export const listParam = (list: Mode) => (list === "platformer" ? { list: "platformer" } : {}) as never;
export const listQuery = (list: Mode) => (list === "platformer" ? "?list=platformer" : "");
export const listName = (list: Mode) => (list === "platformer" ? "Platformer" : "Classic");
/** "00:01:23.456" */
export { fmtTime } from "../aredl";
/** the box of filters above a table: the filters on the left, sorting on the right */
// (AREDL's staff pages have the whole width; beside the menu the filters need a second line on smaller screens)
export function FilterBar({ children, sort, onReset }: { children: ReactNode; sort?: ReactNode; onReset: () => void }) {
  const left = <div className="flex justify-center md:justify-start gap-x-6 gap-y-4 max-w-xl md:max-w-none max-[1399px]:flex-wrap">{children}</div>;
  return (
    <div className="w-full justify-center md:justify-start py-2">
      {sort ? <div className="flex flex-col gap-4 md:flex-row md:justify-between">{left}<div className="flex justify-center md:justify-end gap-x-2 gap-y-4 max-w-xl md:max-w-none md:shrink-0 max-md:flex-wrap">{sort}</div></div> : left}
      <ResetFilters onClick={onReset} />
    </div>
  );
}
/** the frame of AREDL's Submissions, Records, Merges and Stats pages */
export const Panel = ({ children }: { children: ReactNode }) => (
  <main className="h-full flex justify-center"><div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">{children}</div></main>
);
