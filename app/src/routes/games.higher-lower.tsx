import { useEffect, useState, useRef } from "react";
import { CircleCheckBig } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "../lib/cn";
import { get, type Level } from "../lib/api";
import { useSaved, shuffle, Switch, SaveButtons, gamePool } from "../components/games";
import { toast } from "../components/Toaster";
import { Confirm } from "../components/SettingsDialog";
import { meta } from "../lib/meta";

// AREDL's Higher or Lower: is the next level placed higher (harder) or lower than the one you know?
export const Route = createFileRoute("/games/higher-lower")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: meta({ title: "Higher or Lower", description: "Compare two Timmylist placements and keep the streak alive in Higher or Lower." }) }),
  component: HigherLower,
});

// "order" is the shuffled run; "i" the known level, "i + 1" the one to guess. A guess is saved at once, the reveal is only on screen,
// so refreshing in the middle of one just goes on with the next level (like AREDL).
type Game = { order: (string | number)[]; i: number; streak: number; over: boolean; won?: boolean } | null;
type Reveal = { i: number; ok: boolean; pick: "higher" | "lower"; more: boolean };
const WRONG_MS = 1150, COMPLETE_MS = 1100, SWIPE_WAIT_MS = 175, SWIPE_MS = 620; // AREDL's timings
const countMs = (to: number) => Math.min(1125, Math.max(820, to * 0.7));
const PILL = "rounded-full bg-white/6 px-3.5 py-1.25 text-center";
const PILL_K = "text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-secondary-light lg:text-xs";
const PILL_V = "mt-0.5 text-xl font-bold text-white lg:text-2xl";

// AREDL counts the revealed placement up from #0
function CountUp({ to, onDone }: { to: number; onDone: () => void }) {
  const [n, setN] = useState(0), done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    let raf = 0; const t0 = performance.now(), ms = countMs(to);
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); setN(Math.max(1, Math.round(to * (1 - Math.pow(1 - k, 4))))); if (k < 1) raf = requestAnimationFrame(step); else { setN(to); done.current(); } };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{"#" + n}</>;
}

function Card({ l, tag, show, onCounted, result, last }: { l?: Level; tag: string; show: boolean; onCounted?: () => void; result?: "correct" | "wrong"; last?: boolean }) {
  if (!l) return <div className="h-full"><div className="h-full bg-background-darker" /></div>;
  return (
    <div className={cn("h-full", !last && "border-r border-white/10")}>
      <div className={cn("relative isolate h-full overflow-hidden bg-background-light", result === "correct" && "bg-[#7edb87]/12", result === "wrong" && "bg-destructive/8")}>
        {l.thumbnail && <img className="lvl-thumb absolute inset-0 h-full w-full object-cover" src={l.thumbnail} alt={"Thumbnail for " + l.name} />}
        <div className="absolute inset-0 bg-linear-to-b from-black/10 via-black/25 to-black/75" />
        <div className="relative flex h-full flex-col justify-between p-5 lg:p-8">
          <div className="flex w-full justify-center"><span className="inline-flex rounded-full border border-white/12 bg-black/28 px-4 py-1.5 text-sm font-semibold tracking-[0.14em] text-white/95 shadow-[0_8px_18px_rgba(0,0,0,0.22)] backdrop-blur-sm lg:text-base">{tag}</span></div>
          <div className="space-y-3 max-w-[min(100%,28rem)]">
            <div>
              <p className="text-base font-semibold tracking-[0.18em] text-white/78 uppercase lg:text-lg">Placement</p>
              <h2 className="mt-1 font-black leading-none text-white text-shadow-3 tabular-nums" style={{ fontSize: "clamp(3.5rem, 7vw, 4rem)" }}>{show ? (onCounted ? <CountUp to={l.position!} onDone={onCounted} /> : "#" + l.position) : "???"}</h2>
            </div>
            <div><h3 className="clamp-[text-2xl-5xl-clamp] font-bold text-white text-shadow-3 leading-tight wrap-break-word">{l.name}</h3></div>
          </div>
        </div>
        {result && <div className={cn("pointer-events-none absolute inset-0 border-[6px]", result === "correct" ? "border-[#8df09a]/75" : "border-destructive/65")} />}
      </div>
    </div>
  );
}

function HigherLower() {
  const all = Route.useLoaderData();
  const [cfg, setCfg] = useSaved("higher-lower-settings", { duo: false, legacy: false });
  const [game0, setGame] = useSaved<Game>("higher-lower", null);
  const [best, setBest] = useSaved<number>("higher-lower-best", 0);
  const levels = gamePool(all, cfg);
  const every = gamePool(all, { duo: true, legacy: true });
  const lv = (id: string | number) => every.find((l) => String(l.id) === String(id))!;

  // a level that left the list can't be compared any more: back to the menu
  const game = game0 && game0.order.slice(0, game0.i + 2).every((id) => lv(id)) ? game0 : null;
  const [rev, setRev] = useState<Reveal | null>(null), [slide, setSlide] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; setRev(null); setSlide(false); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const fresh = (): Game => ({ order: shuffle(levels).map((l) => l.id), i: 0, streak: 0, over: false });
  const again = () => { stop(); toast("Progress reset.", "warn"); setGame(fresh()); };
  const toMenu = () => { stop(); toast("Progress reset.", "warn"); setGame(null); };
  const [askReset, setAskReset] = useState(false), [askReturn, setAskReturn] = useState(false);
  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <form id="start-higher-lower" className="bg-background-dark clamp-[py-8-24-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl backdrop-blur-md" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (levels.length < 2) { toast("At least two eligible levels are required to start a Higher or Lower run.", true); return; } setGame(fresh()); }}>
          <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
            <h1 className="text-secondary-foreground clamp-[text-4xl-6xl-clamp] font-bold leading-none">HIGHER OR LOWER</h1>
            <p className="mt-5 max-w-3xl text-secondary-light clamp-[text-sm-xl-clamp] leading-relaxed">Compare two Timmylist levels and decide whether the level on the right is ranked higher or lower than the level on the left.</p>
            <div className="mt-6 rounded-full border border-white/10 bg-background-darker px-5 py-2.5 shadow-lg">
              <div className="flex items-center gap-4">
                <div className="rounded-full bg-white/6 px-4 py-2"><p className="text-sm font-semibold tracking-[0.18em] text-secondary-light uppercase lg:text-base">Personal Best</p></div>
                <div className="h-8 w-px bg-white/10" />
                <p className="min-w-10 text-center text-3xl font-bold leading-none text-white lg:text-4xl">{best}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-secondary-light lg:text-base">
              <p>Original Game Reference by:</p>
              <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className="group rounded-sm px-1 text-secondary-light bg-background-light"><p>rapidjonte</p></div></div>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-8"><Switch label="Include 2P (Duo) Levels" checked={cfg.duo} onChange={(v) => setCfg({ ...cfg, duo: v })} />
            <Switch label="Include Legacy Levels" checked={cfg.legacy} onChange={(v) => setCfg({ ...cfg, legacy: v })} /></div>
            <div className="mt-10 flex flex-col items-center gap-3">
              <button type="submit" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 py-2 w-[min(100%,38rem)] min-h-[6.35rem] rounded-[1.45rem] px-12 text-[2.15rem] font-black tracking-[0.09em] disabled:cursor-not-allowed">START</button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  const at = rev ? rev.i : game.i; // while a guess is being revealed the board still shows the pair it was about
  const a = lv(game.order[at]), b = game.order[at + 1] != null ? lv(game.order[at + 1]) : undefined;
  const c = game.order[at + 2] != null ? lv(game.order[at + 2]) : undefined;
  const remaining = Math.max(0, game.order.length - Math.min(game.i + 2, game.order.length));
  const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
  const guess = (higher: boolean) => {
    if (rev || game.over || !b) return;
    const ok = higher ? b.position! <= a.position! : b.position! >= a.position!, more = ok && game.i + 2 < game.order.length;
    const streak = ok ? game.streak + 1 : game.streak;
    if (streak > best) setBest(streak);
    setGame({ order: game.order, streak, i: more ? game.i + 1 : game.i, over: !more, won: ok && !more });
    setRev({ i: game.i, ok, pick: higher ? "higher" : "lower", more }); setSlide(false);
  };
  // once the number has counted up: swipe to the next pair, or go to the end screen
  const counted = () => {
    if (!rev) return;
    if (rev.more) timers.current = [setTimeout(() => setSlide(true), SWIPE_WAIT_MS), setTimeout(stop, SWIPE_WAIT_MS + SWIPE_MS)];
    else timers.current = [setTimeout(stop, rev.ok ? COMPLETE_MS : WRONG_MS)];
  };

  if (game.over && !rev) {
    const cleared = game.order.slice(1, game.streak + 1).map((id, k) => ({ l: lv(id), n: k + 1 })).reverse();
    return (
      <div className="mt-10 flex flex-col items-center gap-8 pb-12">
        <div className="w-full max-w-4xl rounded-4xl border border-white/10 bg-background-dark p-8 text-center shadow-2xl">
          <h1 className="text-5xl font-bold text-white lg:text-6xl">{game.won ? "Run Complete" : "Game Over"}</h1>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-background-darker p-6"><p className="text-sm font-semibold tracking-[0.2em] text-secondary-light uppercase lg:text-base">Final Streak</p><p className="mt-4 leading-[0.92] font-black text-white" style={{ fontSize: "clamp(3.75rem, 7vw, 5.1rem)" }}>{game.streak}</p></div>
            <div className="rounded-2xl border border-white/10 bg-background-darker p-6"><p className="text-sm font-semibold tracking-[0.2em] text-secondary-light uppercase lg:text-base">Best Streak</p><p className="mt-4 leading-[0.92] font-black text-white" style={{ fontSize: "clamp(3.75rem, 7vw, 5.1rem)" }}>{best}</p></div>
          </div>
          <div className="mt-8 flex flex-col items-center gap-3">
            <button type="button" onClick={again} className={BTN.replace(" text-sm font-medium", "") + " bg-primary text-primary-foreground hover:bg-accent h-10 min-w-[16rem] px-8 py-6 rounded-xl text-lg font-semibold"}>Play Again</button>
            <button type="button" onClick={toMenu} className={BTN.replace(" text-sm font-medium", "") + " text-secondary-foreground hover:text-primary-foreground h-10 min-w-[16rem] bg-background-darker px-8 py-6 rounded-xl text-lg font-semibold hover:bg-background-darker"}>Return to Menu</button>
          </div>
        </div>
        {cleared.length > 0 && (
          <div className="w-full max-w-4xl rounded-4xl border border-white/10 bg-background-dark p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-2xl font-bold text-white">Cleared Levels</h2><p className="text-sm text-secondary-light">{cleared.length} correct guess{cleared.length === 1 ? "" : "es"}</p></div>
            <div className="space-y-3">
              {cleared.map(({ l, n }) => (
                <div key={n} className="relative overflow-hidden rounded-xl bg-black/20">
                  {l.thumbnail && <img className="absolute inset-0 h-full w-full object-cover" src={l.thumbnail} alt={"Thumbnail for level " + l.name} />}
                  <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/35 to-black/45" />
                  <div className="relative z-10 flex items-center justify-between gap-4 px-5 py-4">
                    <div className="flex flex-col"><h3 className="clamp-[text-sm-xl-clamp]! font-bold text-shadow-3 text-white">#{l.position} - {l.name}</h3><p className="clamp-[text-xs-lg-clamp]! text-shadow-3 text-white/85">Guess {n}</p></div>
                    <div className="relative inline-block w-max transition-transform align-middle shrink-0">
                      <div className="absolute text-black blur-xs z-0" aria-hidden="true"><CircleCheckBig size={44} aria-hidden="true" /></div>
                      <div className="relative z-10 text-green-400"><CircleCheckBig size={40} aria-hidden="true" /></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const ring = (which: "higher" | "lower") => rev?.pick === which ? (rev.ok ? " scale-[1.02] ring-4 ring-confirm/50 border-confirm" : " scale-[1.02] ring-4 ring-destructive/50 border-destructive") : "";
  return (
    <div className="mt-4 flex flex-col items-center gap-4 pb-20">
      <div className="w-full max-w-600 px-2 lg:px-4">
        <div className="mb-2.5 flex flex-col items-center justify-center gap-0.5 rounded-full border border-white/10 bg-background-dark/70 px-3 py-1.25 shadow-lg backdrop-blur-sm lg:px-4">
          <div className="flex flex-wrap items-center justify-center gap-3 lg:gap-4">
            <div className={PILL}><p className={PILL_K}>Streak</p><p className={PILL_V}>{game.streak}</p></div>
            <div className={PILL}><p className={PILL_K}>Best</p><p className={PILL_V}>{best}</p></div>
            <div className={PILL}><p className={PILL_K}>Remaining</p><p className={PILL_V}>{remaining}</p></div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-px">
            <button type="button" className={BTN.replace(" text-sm font-medium", "") + " hover:text-primary-foreground h-10 rounded-full border border-white/10 bg-destructive-transparent px-5 py-2 text-sm font-semibold uppercase tracking-[0.14em] text-white hover:bg-destructive-transparent hover:brightness-110"} onClick={() => setAskReset(true)}>Reset</button>
            <button type="button" className={BTN.replace(" text-sm font-medium", "") + " hover:text-primary-foreground h-10 rounded-full border border-white/10 bg-white/6 px-5 py-2 text-sm font-semibold uppercase tracking-[0.14em] text-white hover:bg-white/10"} onClick={() => setAskReturn(true)}>Return to Menu</button>
          </div>
        </div>
        <div className="overflow-hidden rounded-4xl border border-white/10 bg-background-dark shadow-2xl">
          <div className={cn("grid h-[50vh] min-h-94 ease-[cubic-bezier(0.16,1,0.3,1)] lg:h-[60vh]", slide && "transition-transform duration-620")} style={{ width: "150%", gridTemplateColumns: "repeat(3, minmax(0px, 1fr))", transform: slide ? "translateX(-33.3333%)" : "translateX(0%)" }}>
            <Card l={a} tag="KNOWN" show />
            <Card l={b} tag="GUESS" show={!!rev} onCounted={rev ? counted : undefined} result={rev ? (rev.ok ? "correct" : "wrong") : undefined} />
            {rev?.more && c ? <Card l={c} tag="UP NEXT" show={false} last /> : <div className="h-full"><div className="h-full bg-background-darker" /></div>}
          </div>
        </div>
        <div className="mt-2 flex flex-col items-center gap-2">
          <div className="flex min-h-13 items-center justify-center text-center sm:min-h-14">
            {rev && b ? (
              <div className="flex flex-col items-center">
                <p className={"text-lg font-semibold uppercase tracking-[0.12em] " + (rev.ok ? "text-[#8df09a]" : "text-destructive")}>{rev.ok ? "Correct guess!" : "Wrong guess."}</p>
                <p className="mt-1 text-sm text-secondary-light lg:text-base">{b.position === a.position ? `${b.name} is tied with ${a.name}. Any guess counts as correct.` : `${b.name} is ranked ${b.position! < a.position! ? "higher" : "lower"} than ${a.name}.`}</p>
              </div>
            ) : <p className="translate-y-1 text-center text-[1.12rem] font-semibold text-white/92 lg:text-[1.48rem]">{b ? b.name + "'s placement is..." : ""}</p>}
          </div>
          <div className="flex flex-wrap justify-center gap-5">
            <div className="flex flex-col items-center"><button type="button" disabled={!!rev} onClick={() => guess(true)} className={cn(BTN, "h-10 min-w-[16.4rem] rounded-full border-4 px-[2.45rem] py-[1.45rem] text-center shadow-[0_16px_32px_rgba(0,0,0,0.38)] transition-all duration-300 hover:scale-[1.03] border-[#4d9157] bg-[#5eb169] text-white hover:bg-[#68bb73]", ring("higher"))}><span className="block text-[2.32rem] font-black leading-none tracking-[0.08em] text-white [text-shadow:0_3px_10px_rgba(0,0,0,0.34)]">HIGHER</span></button></div>
            <div className="flex flex-col items-center"><button type="button" disabled={!!rev} onClick={() => guess(false)} className={cn(BTN, "h-10 min-w-[16.4rem] rounded-full border-4 px-[2.45rem] py-[1.45rem] text-center shadow-[0_16px_32px_rgba(0,0,0,0.38)] transition-all duration-300 hover:scale-[1.03] border-[#9f4d63] bg-[#c5617c] text-white hover:bg-[#cf6c86]", ring("lower"))}><span className="block text-[2.32rem] font-black leading-none tracking-[0.08em] text-white [text-shadow:0_3px_10px_rgba(0,0,0,0.34)]">LOWER</span></button></div>
          </div>
        </div>
      </div>
      {askReset && <Confirm title="Reset Progress" text="Are you sure you want to reset this Higher or Lower run? This cannot be undone." onConfirm={again} onClose={() => setAskReset(false)} />}
      {askReturn && <Confirm title="Return to Menu" text="Returning to the menu will erase your current Higher or Lower run. Are you sure?" onConfirm={toMenu} onClose={() => setAskReturn(false)} />}
    </div>
  );
}
