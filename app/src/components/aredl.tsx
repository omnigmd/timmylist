// Building blocks that AREDL uses on every page, with its exact Tailwind classes.
import type { ReactNode } from "react";
import { useLayoutEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import clsx from "clsx";
import { Tabs as RTabs } from "radix-ui";

export const TAB_CLASS =
  "inline-flex min-w-25 data-[state=inactive]:text-secondary-light cursor-pointer items-center justify-center whitespace-nowrap border-b-4 border-transparent transition-all data-[state=inactive]:hover:text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-primary data-[state=active]:text-secondary-foreground text-lg";

// AREDL's TabSwitch (TabSwitch.js on aredl.net): each label shrinks to fit its tab (never below 11px),
// and every label in the group then uses the smallest of those sizes.
const TAB_SIZES: Record<string, string> = { sm: "clamp-[text-sm-xl-clamp]", md: "clamp-[text-sm-2xl-clamp]", lg: "clamp-[text-sm-3xl-clamp]" };

function useFitGroup(key: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current; if (!box) return;
    let group: number | null = null;
    const fit = () => {
      const spans = [...box.querySelectorAll<HTMLSpanElement>(":scope > button > span")];
      for (const e of spans) {
        e.style.fontSize = ""; e.style.whiteSpace = "nowrap";
        const n = parseFloat(getComputedStyle(e).fontSize || "16"), i = e.parentElement ? e.parentElement.clientWidth : e.clientWidth, a = e.scrollWidth;
        const u = Math.max(11, a <= i || a === 0 || i === 0 ? n : (i / a) * n);
        group = group == null ? u : Math.min(group, u);
      }
      if (group != null) for (const e of spans) e.style.fontSize = Math.max(11, group) + "px";
    };
    fit();
    const ro = new ResizeObserver(() => { group = null; fit(); });
    ro.observe(box);
    return () => ro.disconnect();
  }, [key]);
  return ref;
}

export function Tabs<T extends string>(props: { tabs: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; size?: string }) {
  const size = props.size ?? "sm";
  const ref = useFitGroup(props.tabs.map((t) => String(t.value)).join("|") + "|" + size);
  return (
    <RTabs.Root value={props.value} onValueChange={(v) => props.onChange(v as T)} className="contents">
      <RTabs.List ref={ref} className="shrink-0 flex justify-center gap-4" style={{ outline: "none" }}>
        {props.tabs.map((t) => (
          <RTabs.Trigger key={t.value} value={t.value} className={clsx(TAB_CLASS, "flex-1", TAB_SIZES[size] ?? size, "font-semibold text-center px-4 py-2")}>
            <span className="uppercase inline-block whitespace-nowrap pointer-events-none color-[inherit] font-[inherit] leading-[inherit] tracking-[inherit] text-inherit align-middle">{t.label}</span>
          </RTabs.Trigger>
        ))}
      </RTabs.List>
    </RTabs.Root>
  );
}

// AREDL's search box. "profile" is the version on profile pages: it fits its text, sits in a flex column and has no hover colour.
export function SearchBar(props: { value: string; onChange: (v: string) => void; className?: string; variant?: "profile" }) {
  const prof = props.variant === "profile";
  const bar = (
    <div className={clsx("flex items-center gap-4 bg-background-darker p-2 rounded-xl w-full", prof ? "field-sizing-content max-w-lg" : "max-w-xl", props.className)}>
      <div className="flex items-center justify-center h-6 text-secondary-light">
        <Search className="w-6 h-6" aria-hidden="true" />
      </div>
      <input
        type="text"
        placeholder="Search"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className={prof
          ? "rounded-md text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 bg-transparent text-secondary-light font-medium outline-none focus:ring-0 p-2 w-full hover:bg-transparent"
          : "rounded-md text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-full bg-transparent text-secondary-light font-medium outline-none focus:ring-0 p-2"}
      />
      {props.value && (
        <button type="button" aria-label="Clear search" onClick={() => props.onChange("")} className="flex items-center justify-center h-6 w-6 rounded-md cursor-pointer transition-colors text-secondary-light hover:bg-background-dark hover:text-secondary-foreground">
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );
  return prof ? <div className="flex flex-col hover:bg-transparent">{bar}</div> : bar;
}

// The little name "chip" AREDL puts around every level and player name.
export function UserChip({ name, className }: { name: string; className?: string }) {
  return (
    <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
      <Link to="/profile/user/$name" params={{ name }}>
        <div className={clsx("group rounded-sm px-1 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors", className ?? "text-secondary-light bg-background-light")}>
          <p>{name}</p>
        </div>
      </Link>
    </div>
  );
}

export function Flag({ cc, size = "sm" }: { cc: string; size?: "sm" | "lg" }) {
  const c = (cc || "us").toLowerCase();
  return (
    <Link to="/profile/country/$cc" params={{ cc: c }} className="transition-transform hover:scale-110 block w-max" title={c.toUpperCase()}>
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

// A level row on a thumbnail, as on AREDL's pack and profile pages.
export function LevelRow(props: { id: string | number; position: number | null; name: string; sub: string; thumb?: string | null; grey?: boolean; video?: string | null; by?: { label: string; name: string } | null; extra?: ReactNode; onClick?: () => void; label?: string }) {
  return (
    // AREDL: each row sits in a fade-in box
    <div className="h-full transition-opacity duration-700 ease-in-out opacity-100">
    <div className={clsx("clamp-[h-14-24-clamp] px-2 py-4 flex justify-between w-full items-center gap-2 relative overflow-hidden rounded-xl text-white hover:bg-inherit scale-[0.99] hover:scale-[1.00] cursor-pointer transition-transform mb-1", props.grey && "grayscale")} role="button" tabIndex={0} aria-label={props.label} onClick={props.onClick} onKeyDown={props.onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); props.onClick!(); } } : undefined}>
      {props.thumb ? <img alt="" aria-hidden="true" className="lvl-thumb absolute -z-10 inset-0 w-full h-full object-cover" decoding="async" src={props.thumb} /> : null}
      <Link to="/list/$id" params={{ id: String(props.id) }}>
        <div className="flex items-center gap-2 clamp-[min-h-12-24-clamp]">
          <p className="clamp-[text-xs-2xl-clamp] font-medium text-shadow-3 clamp-[w-8-24-clamp] text-center">{props.position ? "#" + props.position : "—"}</p>
          <div>
            <h3 className="clamp-[text-xs-2xl-clamp] font-medium transition-transform hover:scale-105 text-left text-shadow-3">{props.name}</h3>
            <p className="rec-details text-shadow-3 clamp-[text-xs-lg-clamp]">{props.sub}</p>
          </div>
        </div>
      </Link>
      <div className="flex items-center clamp-[gap-2-8-clamp] justify-end clamp-[mr-1-8-clamp]">
          <div className="flex flex-col">
          {props.by && (
            <Link to="/profile/user/$name" params={{ name: props.by.name }} className="hidden md:block">
              <div className="flex flex-col justify-center items-end gap-1">
                <p className="text-shadow-3 text-right">{props.by.label}</p>
                <h3 className="clamp-[text-sm-2xl-clamp] font-medium transition-transform w-max hover:scale-105 text-right text-shadow-3">{props.by.name}</h3>
              </div>
            </Link>
          )}
          </div>
          {props.extra}
          {props.video && (
            <div className="relative inline-block hover:scale-105 transition-transform align-middle">
              <div className="absolute text-black blur-sm z-0" aria-hidden="true"><YouTubeIcon className="w-16 h-16" /></div>
              <a className="relative z-10" href={props.video} target="_blank" rel="noopener" aria-label="Open completion video"><YouTubeIcon className="w-14 h-14" /></a>
            </div>
          )}
      </div>
    </div>
    </div>
  );
}

export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US") : "");
export const fmtNum = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
