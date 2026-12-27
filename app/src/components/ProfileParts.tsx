// The pieces AREDL's player, country and clan pages share (routes/profile/-shared.tsx): big point totals and ranking lines.
import { Tooltip } from "radix-ui";
import { ThemedImg } from "./ThemedImg";

export const PROFILE_TIP = "z-50 overflow-hidden rounded-md border bg-popover px-2 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2";
export const SECTION = "mt-8 text-center clamp-[px-3-6-clamp]";
export const SECTION_H = "clamp-[text-2xl-4xl-clamp] lg:clamp-[text-lg-2xl-clamp] font-semibold uppercase";

// Settings > Display > "Compact points display" (on by default) shortens big numbers: 9.28k, 12.3k, 105k
const compact = () => { try { return localStorage.getItem("tml-compact") !== "0"; } catch { return true; } };
function shown(value: number) {
  const r = Math.floor(value), c = compact();
  return !r ? "" : c && r >= 100_000 ? Math.floor(r / 1000) + "k" : c && r >= 10_000 ? (Math.floor(r / 100) / 10).toFixed(1) + "k" : c && r >= 1000 ? (Math.floor(r / 10) / 100).toFixed(2) + "k" : String(r);
}

/** A player's total; the exact number shows when you point at it. Unranked players have none ("-"). */
export function UserPoints({ label, value }: { label: string; value: number | null }) {
  const t = value ? shown(value) : "";
  return (
    <div className="text-center text-secondary-foreground">
      <p className="clamp-[text-xl-4xl-clamp] lg:clamp-[text-lg-xl-clamp] leading-[1!important] uppercase">{label}</p>
      <span className="clamp-[text-4xl-6xl-clamp] lg:clamp-[text-xl-4xl-clamp] leading-[1.25!important] font-semibold text-secondary-foreground">
        {t ? (
          <Tooltip.Root delayDuration={0}>
            <Tooltip.Trigger>{t}</Tooltip.Trigger>
            <Tooltip.Portal><Tooltip.Content side="bottom" sideOffset={4} className={PROFILE_TIP}><p>{String(value)}</p></Tooltip.Content></Tooltip.Portal>
          </Tooltip.Root>
        ) : "-"}
      </span>
    </div>
  );
}

/** A country's or clan's total: whole points, never shortened */
export function GroupPoints({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <div className="text-center text-secondary-foreground">
      <p className="clamp-[text-xl-4xl-clamp] lg:clamp-[text-lg-xl-clamp] leading-[1!important] uppercase">{label}</p>
      <span className="clamp-[text-5xl-8xl-clamp] lg:clamp-[text-2xl-4xl-clamp] leading-[1.25!important] font-semibold text-secondary-foreground">{value ? Math.floor(value) : "-"}</span>
    </div>
  );
}

export function Rankings({ title, icon, rows }: { title: string; icon: "globalRank" | "countryRank"; rows: [string, number | null | undefined][] }) {
  return (
    <div className={SECTION}>
      <h3 className={SECTION_H}><ThemedImg name={icon} alt={icon === "globalRank" ? "global rank icon" : "country rank icon"} className="inline h-6 mr-2" />{title}</h3>
      <div className="mt-2">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between border-b py-2"><span className="text-secondary-foreground">{k}</span><span>{v ? "#" + v : "-"}</span></div>)}
      </div>
    </div>
  );
}
