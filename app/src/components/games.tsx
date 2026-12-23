// Pieces every AREDL game page uses: the IMPORT / EXPORT / RESET row, "Return to Menu", switches, inputs,
// a YouTube embed, and saving the game in the browser.
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import type { Level } from "../lib/api";

export const GAME_INPUT =
  "p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content max-w-lg px-6 py-4 rounded-xl bg-background-lighttransparent text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-primary outline-none";
const ROW_BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg h-10 px-4 w-fit clamp-[px-6-12-clamp] py-3 font-semibold rounded-xl text-foreground hover:brightness-110";
export const START_BTN = "cursor-pointer items-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 flex justify-center items-center disabled:cursor-not-allowed max-w-60 py-9 font-semibold rounded-xl w-full mt-8";
export const MENU_BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary hover:scale-105 hover:shadow-lg h-10 bg-background-darker text-white py-1 px-10 rounded-xl hover:brightness-110";

// Saved game state in localStorage (wrapped: private windows and blocked storage just don't save).
export function useSaved<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem("tml-" + key); return s ? (JSON.parse(s) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem("tml-" + key, JSON.stringify(v)); } catch { /* not saved */ } }, [key, v]);
  return [v, setV];
}

export function SaveButtons({ value, onImport, onReset, empty }: { value: unknown; onImport: (v: never) => void; onReset: () => void; empty?: boolean }) {
  const none = empty ?? value == null; // AREDL greys out Export and Reset while there is nothing saved
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [armed, setArmed] = useState(false);
  const code = () => btoa(unescape(encodeURIComponent(JSON.stringify(value))));
  return (
    <div className="flex flex-col items-center w-full">
      <div className="flex flex-wrap justify-center gap-[clamp(0.75rem,0.002rem+1.87vw,1.5rem)] w-full max-w-lg mt-10">
        <button type="button" className={clsx(ROW_BTN, "bg-secondary hover:bg-secondary")} onClick={() => setOpen((o) => !o)}>IMPORT</button>
        <button type="button" disabled={none} className={clsx(ROW_BTN, "bg-confirm-transparent hover:bg-confirm-transparent")} onClick={() => {
          navigator.clipboard.writeText(code()).then(() => setMsg("Save copied. Paste it into Import on any device."), () => { setOpen(true); setText(code()); setMsg("Copy this save code:"); });
        }}>EXPORT</button>
        <button type="button" disabled={none} className={clsx(ROW_BTN, "bg-destructive-transparent hover:bg-destructive-transparent")} onClick={() => { if (!armed) { setArmed(true); setMsg("Press RESET again to start over."); return; } setArmed(false); setMsg(""); onReset(); }}>{armed ? "SURE?" : "RESET"}</button>
      </div>
      {open && (
        <div className="flex gap-2 mt-4 w-full max-w-lg">
          <input className={clsx(GAME_INPUT, "flex-1 py-2 text-sm")} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a save code" />
          <button type="button" className={clsx(ROW_BTN, "bg-primary text-primary-foreground hover:bg-accent px-6")} onClick={() => {
            try { onImport(JSON.parse(decodeURIComponent(escape(atob(text.trim())))) as never); setOpen(false); setMsg("Save loaded."); } catch { setMsg("That save doesn't look right."); }
          }}>LOAD</button>
        </div>
      )}
      {msg && <p className="text-secondary-light text-sm mt-3" role="status">{msg}</p>}
    </div>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex flex-col">
      <label className="flex gap-2 py-2 items-center cursor-pointer">
        <button type="button" role="switch" aria-checked={checked} data-state={checked ? "checked" : "unchecked"} onClick={() => onChange(!checked)} className="peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-background-light transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:bg-primary-light data-[state=unchecked]:bg-background-light-transparent">
          <span data-state={checked ? "checked" : "unchecked"} className="pointer-events-none block h-5 w-5 rounded-full bg-primary shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
        </button>
        <span className="text-foreground">{label}</span>
      </label>
    </div>
  );
}

export function Video({ id, title, fallback }: { id: string | null | undefined; title: string; fallback?: string | null }) {
  return (
    <div className="relative w-full aspect-video h-full overflow-hidden rounded-2xl bg-black/30">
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

// Range of positions, like AREDL's "Range Start / Range End" (empty = every level).
export function inRange(levels: Level[], start: string, end: string, opts: { pending?: boolean; platformer?: boolean } = {}) {
  const a = parseInt(start, 10), b = parseInt(end, 10);
  return levels.filter((l) => {
    if (l.pending && !opts.pending) return false;
    if (l.platformer && !opts.platformer) return false;
    const p = l.position ?? 1e9;
    if (!isNaN(a) && p < a) return false;
    if (!isNaN(b) && p > b) return false;
    return true;
  });
}
export const shuffle = <T,>(a: T[], rnd: () => number = Math.random) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
// Same random numbers for everyone on a given day (the daily Timmydle).
export function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
