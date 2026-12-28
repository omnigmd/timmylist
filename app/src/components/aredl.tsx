// Building blocks that AREDL uses on every page, with its exact Tailwind classes.
import { Separator } from "./ui/separator";
import type { ReactNode } from "react";
import { Children, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { keepList } from "../lib/url";
import { Link, useNavigate } from "@tanstack/react-router";
import { CircleCheckBig, Info, Search, Smartphone, X } from "lucide-react";
import { Tooltip } from "radix-ui";
import { VideoIcon } from "./VideoIcon";
import { cn } from "../lib/cn";
import { levelPrefix } from "../lib/api";
import { Tabs as RTabs } from "radix-ui";

export const TAB_CLASS =
  "inline-flex min-w-25 data-[state=inactive]:text-secondary-light cursor-pointer items-center justify-center whitespace-nowrap border-b-4 border-transparent transition-all data-[state=inactive]:hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-primary data-[state=active]:text-secondary-foreground text-lg";

// AREDL's TabSwitch and FitTextToWidth: each label shrinks to fit its tab (never below 11px), and every label in the group
// then takes the smallest size measured so far.
const TAB_SIZES: Record<string, string> = { sm: "clamp-[text-sm-xl-clamp]", md: "clamp-[text-sm-2xl-clamp]", lg: "clamp-[text-sm-3xl-clamp]" };

function FitText({ children, groupPx, onMeasure }: { children: ReactNode; groupPx: number | null; onMeasure: (px: number) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const words = typeof children === "string" ? children : "";
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const fit = () => {
      el.style.fontSize = ""; el.style.whiteSpace = "nowrap";
      const base = parseFloat(getComputedStyle(el).fontSize || "16"), room = el.parentElement ? el.parentElement.clientWidth : el.clientWidth, natural = el.scrollWidth;
      const next = Math.max(11, natural <= room || natural === 0 || room === 0 ? base : base * (room / natural));
      onMeasure(next);
      el.style.fontSize = groupPx !== null ? Math.max(11, groupPx) + "px" : next >= base ? "" : next + "px";
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el); if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [words, groupPx, onMeasure]);
  return <span ref={ref} aria-hidden={false} className="uppercase inline-block whitespace-nowrap pointer-events-none color-[inherit] font-[inherit] leading-[inherit] tracking-[inherit] text-inherit align-middle">{children}</span>;
}

/** what a tab shows; `Tabs` puts its first child behind its first tab, the second behind the second … */
export const TabPanel = ({ value, className, children }: { value: string; className?: string; children: ReactNode }) => (
  <RTabs.Content value={value} className={cn("focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", className)}>{children}</RTabs.Content>
);
export function Tabs<T extends string>(props: { tabs: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; size?: string; className?: string; children?: ReactNode }) {
  const size = props.size ?? "sm";
  const key = props.tabs.map((t) => t.value + ":" + (typeof t.label === "string" ? t.label : "")).join("|") + "|" + size;
  const [m, setM] = useState<{ key: string; px: number | null }>({ key, px: null });
  const shared = m.key === key ? m.px : null;
  const measure = useCallback((px: number) => setM((o) => { const n = o.key !== key || o.px == null ? px : Math.min(o.px, px); return o.key === key && o.px === n ? o : { key, px: n }; }), [key]);
  return (
    <RTabs.Root value={props.value} onValueChange={(v) => props.onChange(v as T)} className={props.className}>
      <RTabs.List className="shrink-0 flex justify-center gap-4" style={{ outline: "none" }}>
        {props.tabs.map((t) => (
          <RTabs.Trigger key={t.value} value={t.value} className={cn(TAB_CLASS, "flex-1", TAB_SIZES[size] ?? size, "font-semibold text-center px-4 py-2")}>
            <FitText groupPx={shared} onMeasure={measure}>{t.label}</FitText>
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {Children.map(props.children, (child, i) => <TabPanel value={props.tabs[i].value}>{child}</TabPanel>)}
    </RTabs.Root>
  );
}

// AREDL's ListTabSwitch: CLASSIC / PLATFORMER, with how many levels each one has on profiles
export const ListTabs = ({ counts, ...props }: { value: "classic" | "platformer"; onChange: (v: "classic" | "platformer") => void; size?: string; className?: string; counts?: [number, number] }) => (
  <Tabs tabs={[{ value: "classic", label: "Classic" + (counts ? " (" + counts[0] + ")" : "") }, { value: "platformer", label: "Platformer" + (counts ? " (" + counts[1] + ")" : "") }]} {...props} />
);

// AREDL's search box. "profile" is the version on profile pages: it fits its text, sits in a flex column and has no hover colour.
export function SearchBar(props: { value: string; onChange: (v: string) => void; className?: string; variant?: "profile" }) {
  const prof = props.variant === "profile";
  // AREDL shows what you type at once and searches a quarter of a second after you stop
  const [input, setInput] = useState(props.value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), sent = useRef<string[]>([]), send = useRef(props.onChange);
  send.current = props.onChange;
  const type = (v: string, now?: boolean) => { setInput(v); clearTimeout(timer.current); const go = () => { if (v !== props.value) sent.current.push(v); send.current(v); }; if (now) go(); else timer.current = setTimeout(go, 250); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { // our own searches come back in order; anything else was changed from outside (Reset, Clear All)
    const i = sent.current.indexOf(props.value);
    if (i >= 0) sent.current.splice(0, i + 1); else { sent.current = []; setInput(props.value); }
  }, [props.value]);
  const bar = (
    <div className={cn("flex items-center gap-4 bg-background-darker p-2 rounded-xl w-full", prof ? "field-sizing-content max-w-lg" : "max-w-xl", props.className)}>
      <div className="flex items-center justify-center h-6 text-secondary-light">
        <Search className="w-6 h-6" aria-hidden="true" />
      </div>
      <input
        type="text"
        placeholder="Search"
        value={input}
        onChange={(e) => type(e.target.value)}
        className={prof
          ? "rounded-md text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 bg-transparent text-secondary-light font-medium outline-none focus:ring-0 p-2 w-full hover:bg-transparent"
          : "rounded-md text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-full bg-transparent text-secondary-light font-medium outline-none focus:ring-0 p-2"}
      />
      {input && (
        <button type="button" aria-label="Clear search" onClick={() => type("", true)} className="flex items-center justify-center h-6 w-6 rounded-md cursor-pointer transition-colors text-secondary-light hover:bg-background-dark hover:text-secondary-foreground">
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );
  return prof ? <div className="flex flex-col hover:bg-transparent">{bar}</div> : bar;
}

// The little name "chip" AREDL puts around every level and player name.
/** AREDL's UserTags: names that open the player's profile, side by side */
export function UserChips({ names, className }: { names: string[]; className?: string }) {
  return (
    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
      {names.map((n) => (
        <Link key={n} to="/profile/user/$name" params={{ name: n }} search={keepList}>
          <div className={cn("group rounded-sm px-1 text-secondary-light bg-background-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors", className)}><p>{n}</p></div>
        </Link>
      ))}
    </div>
  );
}
export const UserChip = ({ name, className }: { name: string; className?: string }) => <UserChips names={[name]} className={className} />;

export function Flag({ cc, size = "sm", keep }: { cc: string; size?: "sm" | "lg"; keep?: boolean }) {
  const c = (cc || "us").toLowerCase();
  return (
    <Link to="/profile/country/$cc" params={{ cc: c }} {...(keep ? { search: keepList } : {})} className={cn("transition-transform hover:scale-110 block w-max", size === "lg" && "focus:scale-100")} title={c.toUpperCase()}>
      <img className={size === "lg" ? "object-contain min-w-10 min-h-9 max-w-10 max-h-9" : "min-w-8 min-h-8 max-w-8 max-h-8 object-contain"} src={"/assets/flags/" + c + ".svg"} alt={c.toUpperCase()} />
    </Link>
  );
}

export function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" className={className} viewBox="0 6.19 24 11.63">
      <title>YouTube</title>
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.54 12 3.54 12 3.54s-7.5 0-9.38.505A3.02 3.02 0 0 0 .502 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.87.505 9.38.505 9.38.505s7.5 0 9.38-.505a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.502-5.81zM9.54 15.57V8.43L15.82 12l-6.27 3.57z" />
    </svg>
  );
}

/** AREDL's LevelTags: a level's name as a link, with "Legacy - " or "Pending - " in front when it isn't on the main list. Without an id it is only the name. */
export function LevelChip({ id, name, level, className }: { id?: string | number | null; name?: string | null; level?: { position: number | null; legacy?: boolean }; className?: string }) {
  const chip = (
    <div className={cn("group rounded-sm px-1 text-secondary-light bg-background-light", id != null && "cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors", className)}>
      <p>{level && !level.position ? levelPrefix(level) : ""}{name || "Unknown"}</p>
    </div>
  );
  return (
    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
      {id != null ? <Link to="/list/$id" params={{ id: String(id) }} search={keepList}>{chip}</Link> : chip}
    </div>
  );
}

const ROW = "px-2 py-4 flex justify-between w-full items-center gap-2 relative overflow-hidden rounded-xl text-white hover:bg-inherit scale-[0.99] hover:scale-[1.00] cursor-pointer transition-transform";
const TIP = "z-50 overflow-hidden rounded-md border px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 bg-background-semilight max-w-lg overflow-visible";

// AREDL's lists of rows: 4px between two rows, nothing after the last one
export const Rows = ({ children }: { children: ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%", position: "relative", contain: "inline-size" }}>{Children.toArray(children).map((c, i) => <div key={i}>{c}</div>)}</div>
);

// AREDL's row: fades in once its picture has loaded (or after 2.5 seconds), and the whole row is a button.
function RowBox({ thumb, grey, label, onOpen, children }: { thumb?: string | null; grey?: boolean; label?: string; onOpen: () => void; children: ReactNode }) {
  const [ready, setReady] = useState(!thumb);
  useEffect(() => { if (!thumb) { setReady(true); return; } const t = setTimeout(() => setReady(true), 2500); return () => clearTimeout(t); }, [thumb]);
  return (
    <div className={cn("h-full transition-opacity duration-700 ease-in-out", ready ? "opacity-100" : "opacity-0")}>
      <div className={cn("clamp-[h-14-24-clamp]", ROW, grey && "grayscale")} role="button" tabIndex={0} aria-label={label} onClick={onOpen}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(); } }}>
        {thumb ? <img alt="" aria-hidden="true" className="lvl-thumb absolute -z-10 inset-0 w-full h-full object-cover" decoding="async" src={thumb} ref={(el) => { if (el?.complete) setReady(true); }} onLoad={() => setReady(true)} onError={(e) => { e.currentTarget.style.display = "none"; setReady(true); }} /> : null}
        {children}
      </div>
    </div>
  );
}

// A level row on a thumbnail, as on AREDL's pack and profile pages.
export function LevelRow(props: {
  id: string | number; position: number | null; name: string; sub: string; thumb?: string | null; grey?: boolean; video?: string | null;
  /** "Verified by:" and one name, or several people behind "3 people" */
  by?: { label: string; name: string } | null; people?: { publisher: string | null; creators: string[] } | null;
  /** AREDL's role on a player's own rows: Verifier, Publisher, Creator */
  role?: string | null; beaten?: boolean; mobile?: boolean; extra?: ReactNode; onClick?: () => void; label?: string;
}) {
  const nav = useNavigate();
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const pub = props.people?.publisher ?? null, all = props.people?.creators ?? [], others = all.filter((c) => c.toLowerCase() !== (pub || "").toLowerCase());
  const total = others.length + (pub ? 1 : 0), peopleLabel = pub ? (all.length ? "Publisher & Creator(s):" : "Publisher:") : "Creator(s):";
  const by = props.by ?? (total === 1 ? { label: peopleLabel, name: pub || others[0] } : null);
  const chips = (names: string[]) => <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">{names.map((n) => <Link key={n} to="/profile/user/$name" params={{ name: n }} search={keepList}><div className="group rounded-sm px-1 bg-background-light text-white border-secondary-light cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"><p>{n}</p></div></Link>)}</div>;
  return (
    <RowBox thumb={props.thumb} grey={props.grey} label={props.label} onOpen={props.onClick ?? (() => nav({ to: "/list/$id", params: { id: String(props.id) }, search: keepList }))}>
      <Link to="/list/$id" params={{ id: String(props.id) }} search={keepList} onClick={stop}>
        <div className="flex items-center gap-2 clamp-[min-h-12-24-clamp]">
          <p className="clamp-[text-xs-2xl-clamp] font-medium text-shadow-3 clamp-[w-8-24-clamp] text-center">{props.position ? "#" + props.position : "-"}</p>
          <div>
            <h3 className="clamp-[text-xs-2xl-clamp] font-medium transition-transform hover:scale-105 text-left text-shadow-3">{props.name}</h3>
            <p className="rec-details text-shadow-3 clamp-[text-xs-lg-clamp]">{props.sub}</p>
          </div>
        </div>
      </Link>
      <div className="flex items-center clamp-[gap-2-8-clamp] justify-end clamp-[mr-1-8-clamp]">
        <div className="flex flex-col">
          {by ? (
            <Link to="/profile/user/$name" params={{ name: by.name }} className="hidden md:block" onClick={stop}>
              <div className="flex flex-col justify-center items-end gap-1">
                <p className="text-shadow-3 text-right">{by.label}</p>
                <h3 className="clamp-[text-sm-2xl-clamp] font-medium transition-transform w-max hover:scale-105 text-right text-shadow-3">{by.name}</h3>
              </div>
            </Link>
          ) : total > 1 ? (
            <div className="flex flex-col justify-center items-end gap-1">
              <p className="text-shadow-3 text-right">{peopleLabel}</p>
              <Tooltip.Root>
                <Tooltip.Trigger asChild><h3 className="clamp-[text-sm-2xl-clamp] font-medium transition-transform w-max text-right text-shadow-3">{total} people <Info size={28} className="inline-block ml-1" /></h3></Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content side="left" sideOffset={4} className={TIP}>
                    {pub && <><h3>Publisher:</h3>{chips([pub])}<Separator className="my-1" /></>}
                    {all.length > 0 && <><h3>Creator(s):</h3>{chips(all)}</>}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            </div>
          ) : props.role ? <p className="clamp-[text-sm-2xl-clamp] font-medium text-shadow-3 hidden lg:inline">{props.role}</p> : null}
        </div>
        {props.mobile && (
          <div className="relative inline-block transition-transform align-middle">
            <div className="absolute text-black blur-sm z-0" aria-hidden="true"><Smartphone size={64} /></div>
            <div className="relative z-10"><Smartphone size={56} aria-label="Mobile" /></div>
          </div>
        )}
        {props.extra}
        {props.video && (
          <div className="relative inline-block hover:scale-105 transition-transform align-middle">
            <div className="absolute text-black blur-sm z-0" aria-hidden="true"><VideoIcon url={props.video} className="w-16 h-16" /></div>
            <a className="relative z-10" href={props.video} target="_blank" rel="noopener noreferrer" aria-label="Open completion video" onClick={stop}><VideoIcon url={props.video} className="w-14 h-14" /></a>
          </div>
        )}
        {props.beaten && (
          <div className="relative inline-block hover:scale-105 transition-transform align-middle">
            <div className="absolute text-black blur-sm z-0" aria-hidden="true"><CircleCheckBig size={44} /></div>
            <div className="relative z-10"><CircleCheckBig size={40} /></div>
          </div>
        )}
      </div>
    </RowBox>
  );
}

// A finished pack on a profile: AREDL draws it like a level row, with the pack's picture (here: its hardest level's).
export function PackRow({ name, points, thumb }: { name: string; points: number | null; thumb?: string | null }) {
  const nav = useNavigate();
  return (
    <RowBox thumb={thumb} onOpen={() => nav({ to: "/packs/$id", params: { id: name } })}>
      <Link to="/packs/$id" params={{ id: name }} onClick={(e) => e.stopPropagation()}>
        <div className="clamp-[min-h-12-24-clamp] flex flex-col justify-center px-2">
          <h3 className="clamp-[text-xs-2xl-clamp] w-max font-medium transition-transform hover:scale-105 text-left text-shadow-3">{name}</h3>
          {points != null && <p className="rec-details text-shadow-3 clamp-[text-xs-lg-clamp]">{points ? "+" + fmtNum(points) + " points" : ""}</p>}
        </div>
      </Link>
    </RowBox>
  );
}
export const NO_ROWS = "my-6 italic opacity-50 text-center";
/** "+500 points", or the status for a level that isn't placed, like AREDL */
export const pointsText = (position: number | null | undefined, points: number, legacy?: boolean) => (position ? "+" + Math.round(points * 10) / 10 + " points" : legacy ? "Legacy" : "Pending");
/** a platformer completion time, hh:mm:ss.mmm */
export const fmtTime = (ms: number) => { const p = (n: number, w = 2) => String(n).padStart(w, "0"); return p(Math.floor(ms / 3600000)) + ":" + p(Math.floor(ms / 60000) % 60) + ":" + p(Math.floor(ms / 1000) % 60) + "." + p(ms % 1000, 3); };

export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "");
export const fmtNum = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
