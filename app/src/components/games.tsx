// Pieces every AREDL game page uses: the IMPORT / EXPORT / RESET row, "Return to Menu", switches, inputs,
// a YouTube embed, and saving the game in the browser.
import { Confirm, Toggle } from "./SettingsDialog";
import { toast } from "./Toaster";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import type { Level } from "../lib/api";

export const GAME_INPUT =
  "p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content max-w-lg px-6 py-4 rounded-xl bg-background-lighttransparent text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-primary outline-none";
const ROW_BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg h-10 px-4 w-fit clamp-[px-6-12-clamp] py-3 font-semibold rounded-xl text-foreground hover:brightness-110";
export const START_BTN = "cursor-pointer items-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 flex justify-center items-center disabled:cursor-not-allowed max-w-60 py-9 font-semibold rounded-xl w-full mt-8";
export const MENU_BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg h-10 bg-background-darker hover:bg-background-darker hover:text-primary-foreground text-white py-1 px-10 rounded-xl hover:brightness-110";

// Saved game state in localStorage (wrapped: private windows and blocked storage just don't save).
export function useSaved<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem("tml-" + key); return s ? (JSON.parse(s) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem("tml-" + key, JSON.stringify(v)); } catch { /* not saved */ } }, [key, v]);
  return [v, setV];
}

// AREDL's IMPORT / EXPORT / RESET row: Import loads a .json progress file, Export downloads one,
// Reset clears the progress straight away (keeping the settings)
export function SaveButtons({ name, value, onImport, onReset, empty, emptyMsg = "There is no round in progress to export.", confirmReset }: { name: string; value: unknown; onImport: (v: never) => void; onReset: () => void; empty?: boolean; emptyMsg?: string; confirmReset?: boolean }) {
  // AREDL's Level Rank, Alphabet and Higher or Lower ask before resetting (ConfirmModal "Reset Progress")
  const [asking, setAsking] = useState(false);
  const none = empty ?? value == null; // AREDL greys out Export and Reset while there is nothing saved
  const importData = () => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json";
    input.onchange = async () => {
      const f = input.files?.[0]; if (!f) return;
      try { onImport(JSON.parse(await f.text()) as never); toast("Import successful!"); } catch { toast("Invalid file format.", true); }
    };
    input.click();
  };
  const exportData = () => {
    if (none) { toast(emptyMsg, "info"); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, "\t")], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = name + "-progress.json"; a.click(); URL.revokeObjectURL(url);
    toast("Progress exported.");
  };
  return (
    <div className="flex flex-wrap justify-center clamp-[gap-3-6-clamp] w-full max-w-lg mt-10">
      <button type="button" className={clsx(ROW_BTN, "bg-secondary hover:bg-secondary")} onClick={importData}>IMPORT</button>
      <button type="button" disabled={none} className={clsx(ROW_BTN, "bg-confirm-transparent hover:bg-confirm-transparent")} onClick={exportData}>EXPORT</button>
      <button type="button" disabled={none} className={clsx(ROW_BTN, "bg-destructive-transparent hover:bg-destructive-transparent")} onClick={() => { if (confirmReset) setAsking(true); else { onReset(); toast("Progress reset.", "warn"); } }}>RESET</button>
      {asking && <Confirm title="Reset Progress" text="Are you sure you want to reset your progress? This cannot be undone." onConfirm={() => { onReset(); toast("Progress reset.", "warn"); }} onClose={() => setAsking(false)} />}
    </div>
  );
}

export function Switch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = label.replace(/\W+(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase()).replace(/\W/g, "");
  return (
    // AREDL: a plain row with the switch and a label pointing at it
    <div className="flex flex-col">
      <div className="flex gap-2 py-2">
        <Toggle id={id} checked={checked} onChange={onChange} disabled={disabled} />
        <label htmlFor={id}>{label}</label>
      </div>
    </div>
  );
}

export function Video({ id, title, fallback, text }: { id: string | null | undefined; title: string; fallback?: string | null; text?: boolean }) {
  // AREDL writes this line in the games when a level has no verification video
  if (text && !id) return <p className="text-secondary-foreground clamp-[text-xs-base-clamp]">No video available</p>;
  return (
    <div className="relative w-full aspect-video h-full overflow-hidden rounded-2xl">
      {id ? (
        <iframe className="w-full h-full" src={"https://www.youtube.com/embed/" + id + "?rel=0"} title={title} allowFullScreen loading="lazy" />
      ) : fallback ? (
        <img className="w-full h-full object-cover" src={fallback} alt="" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-secondary-light">No video yet</div>
      )}
    </div>
  );
}

export function GameCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("bg-background-dark rounded-xl shadow-lg backdrop-blur-md", className)}>{children}</div>;
}

/** a two-player level, which AREDL's games leave out unless "Include 2P (Duo) Levels" is on */
export const isDuo = (l: Level) => l.tags.includes("2P") || /\(2P\)/i.test(l.name);
// The levels a game can pick from: the classic main list, and the legacy list right below it when it is included
// (legacy levels carry on counting from the last placed one, like AREDL's own positions).
export function gamePool(levels: Level[], opts: { duo?: boolean; legacy?: boolean } = {}) {
  const main = levels.filter((l) => l.position && !l.pending && !l.platformer).sort((a, b) => a.position! - b.position!);
  const old = opts.legacy ? levels.filter((l) => l.legacy && !l.platformer).map((l, i) => ({ ...l, position: main.length + 1 + i })) : [];
  return [...main, ...old].filter((l) => opts.duo || !isDuo(l));
}
export const inRange = (levels: Level[], start: string, end: string) => {
  const [lo, hi] = [start.trim() ? Number(start) : 0, end.trim() ? Number(end) : Infinity].sort((a, b) => a - b);
  return levels.filter((l) => l.position! >= lo && l.position! <= hi);
};
export type RangeErrors = { rangeStart?: { message: string }[]; rangeEnd?: { message: string }[] };
/** AREDL's checks on the "Range Start" and "Range End" fields */
export function rangeErrors(start: string, end: string, max?: number): RangeErrors | null {
  const e: RangeErrors = {};
  for (const [k, v, label] of [["rangeStart", start, "Range start"], ["rangeEnd", end, "Range end"]] as const) {
    if (!v.trim()) continue;
    if (!(Number(v) >= 1)) e[k] = [{ message: label + " must be at least 1." }];
    else if (max && Number(v) > max) e[k] = [{ message: "Invalid range. Only positions 1 to " + max + " exist." }];
  }
  return Object.keys(e).length ? e : null;
}
export const shuffle = <T,>(a: T[], rnd: () => number = Math.random) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
// Same random numbers for everyone on a given day (the daily Timmydle).
export function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
