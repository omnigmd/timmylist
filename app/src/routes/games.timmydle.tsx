import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, CalendarDays, Flag, RotateCcw, Search } from "lucide-react";
import { get, type Change, type Level } from "../lib/api";
import { listAt } from "../lib/timeMachine";
import { VideoPlayer } from "../components/VideoPlayer";
import { Switch, gamePool, inRange, rangeBox, savedNumber, useSaved } from "../components/games";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { NumberField, SubscribeButton } from "../components/ui/form";
import { BTN_DESTRUCTIVE, BTN_SECONDARY, CloseButton, Dialog } from "../components/SettingsDialog";
import { Load } from "../components/Load";
import { toast } from "../components/Toaster";
import { meta } from "../lib/meta";

// AREDL's AREDLE, as Timmydle: guess the level; each guess says how close you are.
export const Route = createFileRoute("/games/timmydle")({
  // the day's level comes from the list as it was at midnight UTC, so it stays the same when the list changes during the day
  loader: async () => {
    const now = new Date(), day = dayKey(now);
    const [levels, changes] = await Promise.all([get<Level[]>("/levels"), get<Change[]>("/changelog").catch(() => [] as Change[])]);
    const before = listAt(levels, changes, new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
    return { levels, dailyAnswer: pickDaily(gamePool(before.length ? before : levels, { duo: true }), day), dailyDayKey: day };
  },
  head: () => ({ meta: meta({ title: "Timmydle", description: "Guess the Timmy level. Each guess gives information about its placement, victors, enjoyment and tags compared to the hidden levels info." }) }),
  component: Timmydle,
});

type Run = { mode: "daily" | "practice"; answer: string | number; guesses: (string | number)[]; over: boolean; gaveUp: boolean; day?: string };
type Saved = { run: Run | null; daily: Run | null; streak: number; best?: number; lastWin: string | null; solved: number };

// AREDLE's day key (UTC yyyy-mm-dd) and its daily pick: the main-list level whose FNV-1a hash of "day:id" is lowest
const dayKey = (d: Date) => [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")].join("-");
const yesterdayKey = (d: Date) => { const t = new Date(d.getTime()); t.setUTCDate(t.getUTCDate() - 1); return dayKey(t); };
const fnv = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function pickDaily(levels: Level[], day: string) {
  if (!levels.length) return null;
  let best = levels[0], bh = fnv(day + ":" + best.id);
  for (let i = 1; i < levels.length; i++) { const l = levels[i], h = fnv(day + ":" + l.id); if (h < bh || (h === bh && String(l.id) < String(best.id))) { best = l; bh = h; } }
  return best;
}

// AREDLE's comparison: equal is correct; within the threshold is close, otherwise far; the arrow points to the answer
const THRESHOLD = { position: 300, victors: 50, enjoyment: 15 };
type Color = "correct" | "close" | "far" | "neutral";
type Dir = "up" | "down" | "none";
function compare(guess: number | null | undefined, answer: number | null | undefined, threshold: number, invert = false): { color: Color; direction: Dir } {
  if (guess == null || answer == null) return { color: "neutral", direction: "none" };
  if (guess === answer) return { color: "correct", direction: "none" };
  const d = answer - guess;
  return { color: Math.abs(d) <= threshold ? "close" : "far", direction: (invert ? d < 0 : d > 0) ? "up" : "down" };
}
const BG: Record<Color, string> = { correct: "bg-confirm", close: "bg-amber-500", far: "bg-destructive", neutral: "bg-background-light" };
const FG: Record<Color, string> = { correct: "text-white", close: "text-neutral-900", far: "text-white", neutral: "text-secondary-foreground" };
const LABEL: Record<Dir, string> = { up: "Too Low", down: "Too High", none: "" };
const SQUARE: Record<Color, string> = { correct: "🟩", close: "🟨", far: "🟥", neutral: "⬜" };
const KEYCAPS = [...Array.from({ length: 10 }, (_, i) => i + String.fromCodePoint(65039, 8419)), String.fromCodePoint(128287)];
const GRID = "grid-cols-[minmax(150px,1.6fr)_repeat(3,minmax(96px,1fr))_minmax(170px,2fr)]";
const victors = (l: Level) => l.records_count ?? 0;
const enjoy = (l: Level) => l.edel_enjoyment ?? null;
const sharedTags = (g: Level, a: Level) => { const t = new Set(a.tags ?? []); return new Set((g.tags ?? []).filter((x) => t.has(x))); };

function Cell({ color, className, children }: { color: Color; className?: string; children: React.ReactNode }) {
  return <div className={"flex flex-col items-center justify-center gap-0.5 rounded-lg p-2 text-center font-semibold min-h-14 wrap-break-word " + BG[color] + " " + FG[color] + (className ? " " + className : "")}>{children}</div>;
}
function NumCell({ guess, answer, threshold, format, invert }: { guess: number | null; answer: number | null; threshold: number; format: (n: number) => string; invert?: boolean }) {
  const { color, direction } = compare(guess, answer, threshold, invert);
  return (
    <Cell color={color}>
      <div className="flex items-center gap-1"><span className={"text-lg font-bold tabular-nums " + FG[color]}>{guess == null ? "—" : format(guess)}</span>{direction === "up" ? <ArrowUp className="w-5 h-5 shrink-0" strokeWidth={3.25} /> : direction === "down" ? <ArrowDown className="w-5 h-5 shrink-0" strokeWidth={3.25} /> : null}</div>
      {LABEL[direction] && <span className={"text-xs font-semibold uppercase tracking-wide " + FG[color]}>{LABEL[direction]}</span>}
    </Cell>
  );
}

// AREDLE's answer panel: the three values share one font size, shrunk from 30px (never under 14px) until all fit
function AnswerStats({ items }: { items: { label: string; value: React.ReactNode; cls: string }[] }) {
  const boxes = useRef<(HTMLDivElement | null)[]>([]), vals = useRef<(HTMLDivElement | null)[]>([]);
  useLayoutEffect(() => {
    const fit = () => {
      vals.current.forEach((v) => { if (v) v.style.fontSize = "30px"; });
      let k = 1;
      vals.current.forEach((v, i) => { const b = boxes.current[i]; if (!v || !b) return; const w = v.scrollWidth, cw = b.clientWidth; if (w > cw && w > 0) k = Math.min(k, cw / w); });
      const size = Math.max(14, Math.floor(30 * k));
      vals.current.forEach((v) => { if (v) v.style.fontSize = size + "px"; });
    };
    fit();
    const ro = new ResizeObserver(fit); boxes.current.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  }, [items.map((x) => String(x.label)).join()]);
  return (
    <div className="grid w-full max-w-xl grid-cols-3 divide-x divide-secondary-light/20 rounded-xl border border-secondary-light/15 bg-background-darker/50 py-3">
      {items.map((it, i) => (
        <div key={it.label} className="flex min-w-0 flex-col items-center gap-1 px-3">
          <span className="text-xs font-semibold uppercase tracking-widest text-secondary-light">{it.label}</span>
          <div ref={(e) => { boxes.current[i] = e; }} className="flex w-full justify-center overflow-hidden"><div ref={(e) => { vals.current[i] = e; }} className={"whitespace-nowrap leading-tight text-secondary-foreground " + it.cls}>{it.value}</div></div>
        </div>
      ))}
    </div>
  );
}

function untilReset() { const n = new Date(); const t = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(); const h = Math.floor(t / 3600000), m = Math.floor((t % 3600000) / 60000), s = Math.floor((t % 60000) / 1000); return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":"); }

/** AREDLE's little clock: its hands show the time left until the daily reset. */
function ResetClock({ clock }: { clock: string }) {
  const [h, m, sec] = clock.split(":").map(Number);
  const hr = (h % 12) * 30 + m / 2, mn = m * 6 + sec / 10, sc = sec * 6;
  return (
    <svg viewBox="0 0 100 100" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle cx="50" cy="50" r="47" className="fill-black/20 stroke-white/15" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1="8" x2="50" y2="14" className="stroke-white/25" strokeWidth="2" transform={"rotate(" + i * 30 + " 50 50)"} />)}
      <line x1="50" y1="50" x2="50" y2="31" className="stroke-secondary-foreground" strokeWidth="4.5" strokeLinecap="round" transform={"rotate(" + hr + " 50 50)"} />
      <line x1="50" y1="50" x2="50" y2="22" className="stroke-secondary-foreground" strokeWidth="3" strokeLinecap="round" transform={"rotate(" + mn + " 50 50)"} />
      <line x1="50" y1="50" x2="50" y2="18" className="stroke-primary" strokeWidth="1.5" strokeLinecap="round" transform={"rotate(" + sc + " 50 50)"} />
      <circle cx="50" cy="50" r="3.5" className="fill-primary" />
    </svg>
  );
}

const schema = z.object({ rangeStart: rangeBox("Range start"), rangeEnd: rangeBox("Range end"), includeLegacy: z.boolean() });

function Timmydle() {
  const { levels: all, dailyAnswer, dailyDayKey } = Route.useLoaderData();
  const [st, setSt] = useSaved<Saved>("timmydle", { run: null, daily: null, streak: 0, best: 0, lastWin: null, solved: 0 });
  // the practice settings of the last round you started
  const [start, setStart] = useSaved<number | string | null>("timmydle-start", null), [end, setEnd] = useSaved<number | string | null>("timmydle-end", null), [legacy, setLegacy] = useSaved("timmydle-legacy", false);
  const [q, setQ] = useState(""); const [clock, setClock] = useState(untilReset());
  const [hi, setHi] = useState(0); const [open, setOpen] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  useEffect(() => { const t = setInterval(() => setClock(untilReset()), 1000); return () => clearInterval(t); }, []);
  const every = useMemo(() => gamePool(all, { duo: true, legacy: true }), [all]);
  const lv = (id: string | number) => every.find((l) => String(l.id) === String(id));
  const today = dayKey(new Date());
  const dr = st.daily && st.daily.day === today && Array.isArray(st.daily.guesses) ? st.daily : null; // older saves stored a different shape
  const startedToday = !!dr, dailyDone = !!dr && dr.over;
  const drWon = !!dr && dr.guesses.some((g) => String(g) === String(dr.answer));
  const canDaily = !!dailyAnswer || startedToday;
  const streakShown = st.lastWin === today || st.lastWin === yesterdayKey(new Date()) ? st.streak : 0;
  const run = st.run && Array.isArray(st.run.guesses) ? st.run : null;
  const playDaily = () => {
    if (dr) { setSt({ ...st, run: dr }); return; }
    if (!dailyAnswer) { toast("No daily level is available right now.", true); return; }
    const r: Run = { mode: "daily", answer: dailyAnswer.id, guesses: [], over: false, gaveUp: false, day: dailyDayKey };
    setSt({ ...st, daily: r, run: r });
  };
  const replayDaily = () => {
    if (!dailyAnswer) { toast("No daily level is available right now.", true); return; }
    const r: Run = { mode: "daily", answer: dailyAnswer.id, guesses: [], over: false, gaveUp: false, day: dailyDayKey };
    setSt({ ...st, daily: r, run: r });
  };
  const form = useForm({
    defaultValues: { rangeStart: savedNumber(start), rangeEnd: savedNumber(end), includeLegacy: legacy },
    validators: { onChange: schema, onSubmit: schema },
    onSubmit: ({ value: v }) => {
      const pool = inRange(gamePool(all, { duo: true, legacy: v.includeLegacy }), v.rangeStart, v.rangeEnd);
      if (!pool.length) { toast("No levels match these settings.", true); return; }
      const turned = v.rangeStart != null && v.rangeEnd != null && v.rangeEnd < v.rangeStart;
      setStart(turned ? v.rangeEnd : v.rangeStart); setEnd(turned ? v.rangeStart : v.rangeEnd); setLegacy(v.includeLegacy);
      setSt({ ...st, run: { mode: "practice", answer: pool[Math.floor(Math.random() * pool.length)].id, guesses: [], over: false, gaveUp: false } });
    },
  });

  if (!run) {
    return (
      <div className="flex justify-center min-h-[calc(100dvh-16rem)] py-6">
        <div className="bg-background-dark clamp-[py-5-8-clamp] clamp-[px-6-20-clamp] rounded-xl shadow-lg w-full max-w-7xl backdrop-blur-md flex flex-col">
          <h1 className="text-center text-secondary-foreground font-bold" style={{ fontSize: "3.25rem" }}>TIMMYDLE</h1>
          <p className="text-center my-4 text-secondary-light text-base max-w-2xl mx-auto">Guess the Timmy level. Each guess gives information about its placement, victors, enjoyment and tags compared to the hidden levels info.</p>
          <div className="grid lg:grid-cols-2 gap-5 items-stretch flex-1">
            <div className="flex flex-col text-center bg-background-darker rounded-xl p-4 lg:min-h-[24rem]">
              <h2 className="text-secondary-foreground text-xl font-bold">Daily Challenge</h2>
              <p className="mt-3 text-sm text-secondary-light">Everyone gets the same level every single day, with a fresh level selection being picked specifically at midnight UTC.</p>
              <div className="flex-1 flex flex-col justify-evenly">
                <div className="self-center flex items-center gap-2.5"><ResetClock clock={clock} /><div className="flex flex-col leading-tight"><span className="font-mono text-base font-semibold tabular-nums text-secondary-foreground">{clock}</span><span className="text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-secondary-light">Until reset</span></div></div>
                <div className="self-center flex items-center gap-2.5 rounded-full border border-white/10 bg-black/20 px-4 py-1.5 shadow-lg"><span className="rounded-full bg-white/6 px-9 py-1.5 text-sm font-semibold uppercase tracking-[0.18em] text-secondary-light leading-none">Streak</span><span className="h-6 w-px bg-white/10" /><span className="min-w-6 text-center text-xl font-bold leading-none text-white">{streakShown}</span></div>
                <div className="flex flex-col items-center gap-2"><CalendarDays className="w-12 h-12 text-primary" /><p className="text-secondary-foreground text-lg font-semibold">{new Date(today + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}</p>{dailyDone ? (drWon ? <p className="text-confirm font-medium text-base">Solved in {dr!.guesses.length} {dr!.guesses.length === 1 ? "guess" : "guesses"}</p> : <p className="text-destructive font-medium text-base">Gave up after {dr!.guesses.length} {dr!.guesses.length === 1 ? "guess" : "guesses"}</p>) : startedToday ? <p className="text-secondary-light text-base">In progress · {dr!.guesses.length} {dr!.guesses.length === 1 ? "guess" : "guesses"}</p> : <p className="text-secondary-light text-base">Not played yet</p>}</div>
              </div>
              <div className="flex flex-col gap-2">
                <button type="button" disabled={!canDaily} onClick={playDaily} className="cursor-pointer whitespace-nowrap ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 flex items-center justify-center gap-3 py-4 text-base font-semibold rounded-xl w-full"><CalendarDays className="w-5 h-5" />{canDaily ? (dailyDone ? "VIEW TODAY'S RESULT" : startedToday ? "CONTINUE DAILY" : "PLAY DAILY") : "DAILY UNAVAILABLE"}</button>
                {startedToday && <button type="button" onClick={replayDaily} className="cursor-pointer whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:bg-accent focus:ring-primary h-10 flex items-center justify-center gap-2 text-secondary-light hover:text-secondary-foreground px-4 py-1"><RotateCcw className="w-4 h-4" />Replay today&apos;s level</button>}
              </div>
            </div>
            <form id="start-timmydle-practice" className="flex flex-col bg-background-darker rounded-xl p-4 lg:min-h-[24rem]" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
              <h2 className="text-center text-secondary-foreground text-xl font-bold">Practice</h2>
              <p className="mt-3 text-center text-sm text-secondary-light">Completely random levels, as many as you would like to try. You can leave the range empty for the whole list.</p>
              <div className="flex-1 flex flex-col justify-evenly">
                <div className="self-center flex items-center gap-2.5 rounded-full border border-white/10 bg-black/20 px-4 py-1.5 shadow-lg"><span className="rounded-full bg-white/6 px-9 py-1.5 text-sm font-semibold uppercase tracking-[0.18em] text-secondary-light leading-none">Solved</span><span className="h-6 w-px bg-white/10" /><span className="min-w-6 text-center text-xl font-bold leading-none text-white">{st.solved}</span></div>
                <div className="flex gap-4">
                  <form.Field name="rangeStart">{(f) => <NumberField f={f} label="Range Start" placeholder="Start" className="text-center" wrapper="w-full text-center" />}</form.Field>
                  <form.Field name="rangeEnd">{(f) => <NumberField f={f} label="Range End" placeholder="End" className="text-center" wrapper="w-full text-center" />}</form.Field>
                </div>
                <div className="self-center flex flex-col gap-1"><form.Field name="includeLegacy">{(f) => <Switch label="Include Legacy Levels" checked={f.state.value} onChange={f.handleChange} />}</form.Field></div>
              </div>
              <SubscribeButton form={form} label="START PRACTICE" className="py-4 font-semibold rounded-xl w-full" />
            </form>
          </div>
        </div>
      </div>
    );
  }

  const ans = lv(run.answer);
  if (!ans) {
    return (
      <div className="flex flex-col items-center gap-4 mt-20">
        <p className="text-secondary-light text-lg">This level is no longer available.</p>
        <button type="button" onClick={() => setSt({ ...st, run: null })} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-8 py-3 rounded-xl font-semibold">Return to Menu</button>
      </div>
    );
  }
  const guessed = new Set(run.guesses.map(String));
  const term = q.trim().toLowerCase();
  const sugg = term ? every.filter((l) => !guessed.has(String(l.id)) && l.name.toLowerCase().includes(term)).slice(0, 8) : [];
  const save = (next: Run, extra: Partial<Saved> = {}) => setSt({ ...st, ...extra, run: next, ...(next.mode === "daily" ? { daily: next } : {}) });
  const guess = (l: Level) => {
    if (run.over) return; setQ(""); setOpen(false); setHi(0);
    const guesses = [...run.guesses, l.id], won = String(l.id) === String(ans.id);
    const next: Run = { ...run, guesses, over: won };
    const extra: Partial<Saved> = {};
    if (won && run.mode === "daily" && st.lastWin !== today) { const n = st.lastWin === yesterdayKey(new Date()) ? st.streak + 1 : 1; extra.streak = n; extra.best = Math.max(st.best ?? 0, n); extra.lastWin = today; }
    if (won && run.mode === "practice") extra.solved = st.solved + 1;
    save(next, extra);
  };
  const giveUp = () => save({ ...run, over: true, gaveUp: true });
  const newLevel = () => { const pool = inRange(gamePool(all, { duo: true, legacy }), savedNumber(start), savedNumber(end)); if (!pool.length) { toast("No levels match your practice settings.", true); return; } const a = pool[Math.floor(Math.random() * pool.length)]; setSt({ ...st, run: { mode: "practice", answer: a.id, guesses: [], over: false, gaveUp: false } }); };
  const won = run.guesses.some((g) => String(g) === String(ans.id));
  const gs = run.guesses.map((id) => lv(id)).filter(Boolean) as Level[];
  // AREDLE's "Copy Round Information"
  const copyRound = () => {
    const d = new Date(), [yy, mm, dd] = (run.day || "").split("-").map(Number);
    const date = run.mode === "daily" && run.day ? mm + "/" + dd + "/" + String(yy).slice(-2) : d.getMonth() + 1 + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(-2);
    const label = run.mode === "daily" ? "Daily Challenge" : "Practice";
    const head = won ? "TIMMYDLE " + label + " (" + date + ") in " + gs.length : "TIMMYDLE " + label + " (" + date + ") - Gave up";
    const row = (f: (g: Level) => Color) => gs.map((g) => SQUARE[f(g)]).join("");
    const pl = row((g) => compare(g.position, ans.position, THRESHOLD.position, true).color);
    const vi = row((g) => compare(victors(g), victors(ans), THRESHOLD.victors).color);
    const en = row((g) => compare(enjoy(g), enjoy(ans), THRESHOLD.enjoyment).color);
    const tg = gs.map((g) => { if (String(g.id) === String(ans.id)) return "🟩"; const n = sharedTags(g, ans).size; return KEYCAPS[n] ?? String(n); }).join("");
    const text = [head, "", pl + " - Placement", vi + " - Victors", en + " - Enjoyment", tg + " - Tags", "", location.origin + location.pathname].join("\n");
    navigator.clipboard.writeText(text).then(() => toast("Copied to clipboard!"), () => toast("Could not copy to clipboard.", true));
  };
  // AREDL's Button after tailwind-merge: the size/variant classes it is given replace the conflicting base ones
  const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
  const pub = ans.publisher || ans.verifier;
  return (
    <div className="flex flex-col items-center mt-8 pb-16 clamp-[px-2-8-clamp]">
      <div className="w-full max-w-5xl bg-background-dark rounded-xl shadow-lg clamp-[p-4-10-clamp] flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-1"><h1 className="text-5xl font-bold text-secondary-foreground">TIMMYDLE</h1><p className="text-secondary-light">{run.mode === "daily" ? "Daily Challenge" : "Practice"} · {run.guesses.length} {run.guesses.length === 1 ? "guess" : "guesses"}</p></div>
        {run.over ? (
          <div className="flex flex-col items-center gap-5 w-full">
            {won ? <div className="text-confirm text-2xl font-bold text-center">Correct, the level was {ans.name}!</div> : <div className="text-destructive text-2xl font-bold text-center">The level was: {ans.name}</div>}
            <div className="flex w-full justify-center">
              <div className="flex w-full flex-col items-center gap-4">
                <AnswerStats items={[
                  { label: "Placement", value: "#" + ans.position, cls: "font-black tabular-nums" },
                  { label: "Level ID", value: ans.level_id ?? "Unknown", cls: "font-semibold tabular-nums" },
                  { label: "Published by", value: pub ? <Link to="/profile/user/$name" params={{ name: pub }} className="transition-colors hover:text-primary">{pub}</Link> : "Unknown", cls: "font-semibold" },
                ]} />
                {ans.video_url ? (
                  <div className="relative w-full max-w-xl aspect-video">
                    <div className="absolute inset-0 z-0 grid place-items-center"><Load /></div>
                    <div className="relative z-10 h-full"><VideoPlayer videoUrl={ans.video_url} /></div>
                  </div>
                ) : (
                  <div className="flex w-full max-w-xl justify-center"><p className="text-secondary-foreground clamp-[text-xs-base-clamp]">No video available</p></div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {run.mode === "practice" && <button type="button" onClick={newLevel} className={BTN + " bg-confirm text-confirm-foreground hover:bg-confirm/90 h-10 px-8 py-3 rounded-xl font-semibold"}>New Level</button>}
              <button type="button" onClick={() => setSt({ ...st, run: null })} className={BTN + " bg-primary text-primary-foreground hover:bg-accent h-10 px-8 py-3 rounded-xl font-semibold"}>Return to Menu</button>
              <button type="button" onClick={copyRound} className={BTN + " bg-primary text-primary-foreground hover:bg-accent h-10 px-8 py-3 rounded-xl font-semibold"}>Copy Round Information</button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative w-full max-w-xl">
              <div className="flex items-center gap-3 bg-background-darker p-2 rounded-xl">
                <Search className="w-6 h-6 text-secondary-light shrink-0 ml-1" />
                <input type="text" autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
                  onKeyDown={(e) => { if (!open || !sugg.length) return; if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % sugg.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h - 1 + sugg.length) % sugg.length); } else if (e.key === "Enter") { e.preventDefault(); guess(sugg[hi]); } else if (e.key === "Escape") setOpen(false); }}
                  className="rounded-md text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-full bg-transparent hover:bg-transparent p-2 text-secondary-foreground outline-none" placeholder="Guess a level..." aria-label="Guess a level" />
              </div>
              {open && sugg.length > 0 && (
                <ul className="absolute z-20 mt-2 w-full max-h-72 overflow-y-auto rounded-xl bg-background-light shadow-2xl">
                  {sugg.map((l, k) => <li key={String(l.id)}><button type="button" onMouseEnter={() => setHi(k)} onMouseDown={(e) => { e.preventDefault(); guess(l); }} className={k === hi ? "w-full text-left px-4 py-3 transition-colors bg-primary text-primary-foreground" : "w-full text-left px-4 py-3 transition-colors text-secondary-foreground hover:bg-background-semilight"}>{l.name}</button></li>)}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => setConfirmGiveUp(true)} className="cursor-pointer justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-secondary text-secondary-foreground hover:text-primary-foreground h-10 flex items-center gap-2 px-6 py-2 rounded-xl"><Flag className="w-4 h-4" />Give Up</button>
              <button type="button" onClick={() => setSt({ ...st, run: null })} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg hover:text-primary-foreground focus:ring-primary h-10 px-6 py-2 rounded-xl bg-background-darker hover:bg-background-darker">Return to Menu</button>
            </div>
            {confirmGiveUp && (
              <Dialog title="Give Up" sub="Reveal the answer and end this round?" onClose={() => setConfirmGiveUp(false)}
                footer={<><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton><CloseButton className={BTN_DESTRUCTIVE} onClick={giveUp}>Give Up</CloseButton></>}>{null}</Dialog>
            )}
          </>
        )}
        {gs.length > 0 && (
          <div className="w-full overflow-x-auto">
            <div className="min-w-190 space-y-2">
              <div className={"grid gap-2 px-1 text-secondary-light text-sm font-semibold uppercase tracking-wide " + GRID}>{["Level", "Placement", "Victors", "Enjoyment", "Tags"].map((h) => <div key={h} className="text-center">{h}</div>)}</div>
              {[...gs].reverse().map((g) => { const shared = sharedTags(g, ans); return (
                <div key={String(g.id)} className={"grid gap-2 " + GRID}>
                  <Cell color={String(g.id) === String(ans.id) ? "correct" : "neutral"} className="text-base">{g.name}</Cell>
                  <NumCell guess={g.position ?? null} answer={ans.position ?? null} threshold={THRESHOLD.position} format={(n) => "#" + n} invert />
                  <NumCell guess={victors(g)} answer={victors(ans)} threshold={THRESHOLD.victors} format={(n) => n.toString()} />
                  <NumCell guess={enjoy(g)} answer={enjoy(ans)} threshold={THRESHOLD.enjoyment} format={(n) => (Math.round(n * 100) / 100).toString()} />
                  <div className="flex flex-wrap items-center justify-center gap-1 rounded-lg bg-background-light p-2 min-h-14">
                    {g.tags?.length ? g.tags.map((t) => (
                      <div key={t} className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={"group bg-background-light clamp-[text-sm-lg-clamp] lg:text-md rounded-md border px-1.5 py-0.5 text-sm " + (shared.has(t) ? "bg-confirm text-white border-transparent font-semibold" : "border-secondary-light text-secondary-light")}><p>{t}</p></div></div>
                    )) : <span className="text-secondary-light">—</span>}
                  </div>
                </div>
              ); })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
