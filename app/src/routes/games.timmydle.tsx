import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, CalendarDays, Flag, Search } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { GAME_INPUT, MENU_BTN, Switch, inRange, seeded, useSaved } from "../components/games";
import { toast } from "../components/Toaster";

// AREDL's AREDLE, as Timmydle: guess the level; each guess says how close you are.
export const Route = createFileRoute("/games/timmydle")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmydle" }] }),
  component: Timmydle,
});

type Run = { mode: "daily" | "practice"; answer: string | number; guesses: (string | number)[]; over: boolean; gaveUp: boolean; day?: string };
type Saved = { run: Run | null; daily: { day: string; solved: boolean; guesses: number } | null; streak: number; lastWin: string; solved: number };
const today = () => { const d = new Date(); return d.getUTCFullYear() + "-" + (d.getUTCMonth() + 1) + "-" + d.getUTCDate(); };
const CELL = "rounded-lg px-2 py-2 text-center text-sm font-semibold flex items-center justify-center gap-1 min-h-12";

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

const INP = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content max-w-lg text-center";

function Timmydle() {
  const all = Route.useLoaderData();
  const ranked = all.filter((l) => l.position && !l.platformer);
  const [st, setSt] = useSaved<Saved>("timmydle", { run: null, daily: null, streak: 0, lastWin: "", solved: 0 });
  const [start, setStart] = useState(""); const [end, setEnd] = useState(""); const [pending, setPending] = useState(false);
  const [q, setQ] = useState(""); const [clock, setClock] = useState(untilReset());
  useEffect(() => { const t = setInterval(() => setClock(untilReset()), 1000); return () => clearInterval(t); }, []);
  const lv = (id: string | number) => all.find((l) => String(l.id) === String(id));
  const dailyAnswer = useMemo(() => { if (!ranked.length) return null; const d = today(); let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ranked[Math.floor(seeded(h)() * ranked.length)]; }, [ranked.length]);
  const run = st.run;
  const playedToday = st.daily?.day === today();

  if (!run) {
    return (
      <div className="flex justify-center min-h-[calc(100dvh-16rem)] py-6">
        <div className="bg-background-dark clamp-[py-5-8-clamp] clamp-[px-6-20-clamp] rounded-xl shadow-lg w-full max-w-7xl backdrop-blur-md flex flex-col">
          <h1 className="text-center text-secondary-foreground font-bold">TIMMYDLE</h1>
          <p className="text-center my-4 text-secondary-light text-base max-w-2xl mx-auto">Guess the Timmy level. Each guess gives information about how close you are: its placement, verifier, creator, points and tags.</p>
          <div className="grid lg:grid-cols-2 gap-5 items-stretch flex-1">
            <div className="flex flex-col text-center bg-background-darker rounded-xl p-4 lg:min-h-[24rem]">
              <h2 className="text-secondary-foreground text-xl font-bold">Daily Challenge</h2>
              <p className="mt-3 text-sm text-secondary-light">Everyone gets the same level every single day, with a fresh level selection being picked specifically at midnight UTC.</p>
              <div className="flex-1 flex flex-col justify-evenly">
                <div className="self-center flex items-center gap-2.5"><ResetClock clock={clock} /><div className="flex flex-col leading-tight"><span className="font-mono text-base font-semibold tabular-nums text-secondary-foreground">{clock}</span><span className="text-[0.6rem] font-semibold uppercase tracking-[0.15em] text-secondary-light">Until reset</span></div></div>
                <div className="self-center flex items-center gap-2.5 rounded-full border border-white/10 bg-black/20 px-4 py-1.5 shadow-lg"><span className="rounded-full bg-white/6 px-9 py-1.5 text-sm font-semibold uppercase tracking-[0.18em] text-secondary-light leading-none">Streak</span><span className="h-6 w-px bg-white/10" /><span className="min-w-6 text-center text-xl font-bold leading-none text-white">{st.streak}</span></div>
                <div className="flex flex-col items-center gap-2"><CalendarDays className="w-12 h-12 text-primary" /><p className="text-secondary-foreground text-lg font-semibold">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p><p className="text-secondary-light text-base">{playedToday ? (st.daily!.solved ? "Solved in " + st.daily!.guesses + " guesses" : "Not solved") : "Not played yet"}</p></div>
              </div>
              <div className="flex flex-col gap-2"><button onClick={() => { if (!dailyAnswer) { toast("No daily level is available right now.", true); return; } setSt({ ...st, run: { mode: "daily", answer: dailyAnswer.id, guesses: [], over: playedToday, gaveUp: false, day: today() } }); }} className="cursor-pointer whitespace-nowrap ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 flex items-center justify-center gap-3 py-4 text-base font-semibold rounded-xl w-full"><CalendarDays className="w-5 h-5" />{playedToday ? "SEE TODAY'S LEVEL" : "PLAY DAILY"}</button></div>
            </div>
            <form id="start-timmydle-practice" className="flex flex-col bg-background-darker rounded-xl p-4 lg:min-h-[24rem]" onSubmit={(e) => { e.preventDefault(); const pool = inRange(all, start, end, { pending }); if (!pool.length) { toast("No levels match these settings.", true); return; } const a = pool[Math.floor(Math.random() * pool.length)]; setSt({ ...st, run: { mode: "practice", answer: a.id, guesses: [], over: false, gaveUp: false } }); }}>
              <h2 className="text-center text-secondary-foreground text-xl font-bold">Practice</h2>
              <p className="mt-3 text-center text-sm text-secondary-light">Completely random levels, as many as you would like to try. You can leave the range empty for the whole list.</p>
              <div className="flex-1 flex flex-col justify-evenly">
                <div className="self-center flex items-center gap-2.5 rounded-full border border-white/10 bg-black/20 px-4 py-1.5 shadow-lg"><span className="rounded-full bg-white/6 px-9 py-1.5 text-sm font-semibold uppercase tracking-[0.18em] text-secondary-light leading-none">Solved</span><span className="h-6 w-px bg-white/10" /><span className="min-w-6 text-center text-xl font-bold leading-none text-white">{st.solved}</span></div>
                <div className="flex gap-4">
                  <div className="flex flex-col w-full text-center"><label htmlFor="rangeStart">Range Start</label><input className={INP} inputMode="numeric" id="rangeStart" placeholder="Start" type="text" value={start} onChange={(e) => setStart(e.target.value)} /></div>
                  <div className="flex flex-col w-full text-center"><label htmlFor="rangeEnd">Range End</label><input className={INP} inputMode="numeric" id="rangeEnd" placeholder="End" type="text" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
                </div>
                <div className="self-center flex flex-col gap-1"><Switch label="Include Pending Levels" checked={pending} onChange={setPending} /></div>
              </div>
              <button className="cursor-pointer items-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 flex justify-center disabled:cursor-not-allowed py-4 font-semibold rounded-xl w-full" type="submit"><p>START PRACTICE</p></button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const ans = lv(run.answer)!;
  const guessed = new Set(run.guesses.map(String));
  const sugg = q.trim() ? all.filter((l) => !guessed.has(String(l.id)) && l.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const finish = (won: boolean, guesses: number) => {
    const s2 = { ...st };
    if (run.mode === "daily") { s2.daily = { day: today(), solved: won, guesses }; const y = new Date(Date.now() - 86400000); const yd = y.getUTCFullYear() + "-" + (y.getUTCMonth() + 1) + "-" + y.getUTCDate(); s2.streak = won ? (st.lastWin === yd ? st.streak + 1 : 1) : 0; if (won) s2.lastWin = today(); }
    else if (won) s2.solved = st.solved + 1;
    return s2;
  };
  const guess = (l: Level) => {
    if (run.over) return; setQ("");
    const guesses = [...run.guesses, l.id], won = String(l.id) === String(ans.id);
    const next: Run = { ...run, guesses, over: won };
    setSt({ ...(won ? finish(true, guesses.length) : st), run: next });
  };
  const cmp = (g: Level) => {
    const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
    const creators = (l: Level) => [l.publisher, ...l.creators].filter(Boolean).map((x) => x!.toLowerCase());
    const shared = creators(g).some((c) => creators(ans).includes(c));
    const tagHit = g.tags.filter((t) => ans.tags.includes(t)).length;
    const pd = (g.position ?? 999) - (ans.position ?? 999);
    return [
      { k: "Level", v: g.name, ok: String(g.id) === String(ans.id) ? "y" : "n" },
      { k: "Placement", v: g.position ? "#" + g.position : "-", ok: pd === 0 ? "y" : Math.abs(pd) <= 2 ? "c" : "n", dir: pd > 0 ? "up" : pd < 0 ? "down" : null },
      { k: "Verifier", v: g.verifier || "-", ok: same(g.verifier, ans.verifier) ? "y" : "n" },
      { k: "Creator", v: g.publisher || g.creators[0] || "-", ok: shared ? "y" : "n" },
      { k: "Points", v: String(g.points), ok: g.points === ans.points ? "y" : Math.abs(g.points - ans.points) <= 15 ? "c" : "n", dir: g.points < ans.points ? "up" : g.points > ans.points ? "down" : null },
      { k: "Tags", v: g.tags.length ? g.tags.slice(0, 3).join(", ") : "-", ok: tagHit && tagHit === ans.tags.length && tagHit === g.tags.length ? "y" : tagHit ? "c" : "n" },
    ];
  };
  const won = run.guesses.some((g) => String(g) === String(ans.id));
  // AREDLE's "Copy Round Information": title, a row of squares per column, then the page address
  const copyRound = () => {
    const SQ: Record<string, string> = { y: "🟩", c: "🟨", n: "🟥" };
    const KEY = [...Array.from({ length: 10 }, (_, i) => i + String.fromCodePoint(65039, 8419)), String.fromCodePoint(128287)];
    const gs = run.guesses.map((id) => lv(id)).filter(Boolean) as Level[];
    const d = new Date(), [yy, mm, dd] = (run.day || "").split("-").map(Number);
    const date = run.mode === "daily" && run.day ? mm + "/" + dd + "/" + String(yy).slice(-2) : d.getMonth() + 1 + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(-2);
    const label = run.mode === "daily" ? "Daily Challenge" : "Practice";
    const head = won ? "TIMMYDLE " + label + " (" + date + ") in " + gs.length : "TIMMYDLE " + label + " (" + date + ") - Gave up";
    const row = (k: string) => gs.map((g) => SQ[cmp(g).find((c) => c.k === k)!.ok]).join("");
    const tags = gs.map((g) => (String(g.id) === String(ans.id) ? "🟩" : KEY[g.tags.filter((t) => ans.tags.includes(t)).length] ?? String(g.tags.filter((t) => ans.tags.includes(t)).length))).join("");
    const text = [head, "", row("Placement") + " - Placement", row("Verifier") + " - Verifier", row("Creator") + " - Creator", row("Points") + " - Points", tags + " - Tags", "", location.origin + location.pathname].join("\n");
    navigator.clipboard.writeText(text).then(() => toast("Copied to clipboard!"), () => toast("Could not copy to clipboard.", true));
  };
  return (
    <div className="flex flex-col items-center mt-8 pb-16 clamp-[px-2-8-clamp]">
      <div className="w-full max-w-5xl bg-background-dark rounded-xl shadow-lg clamp-[p-4-10-clamp] flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-1"><h1 className="text-5xl font-bold text-secondary-foreground">TIMMYDLE</h1><p className="text-secondary-light">{run.mode === "daily" ? "Daily Challenge" : "Practice"} · {run.guesses.length} guesses</p></div>
        {!run.over ? (
          <div className="relative w-full max-w-xl">
            <div className="flex items-center gap-3 bg-background-darker p-2 rounded-xl"><Search className="w-6 h-6 text-secondary-light shrink-0 ml-1" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && sugg[0]) guess(sugg[0]); }} className="rounded-md text-lg w-full bg-transparent p-2 text-secondary-foreground outline-none placeholder:text-secondary-light" placeholder="Guess a level..." aria-label="Guess a level" /></div>
            {sugg.length > 0 && (
              <div className="absolute z-30 mt-1 w-full rounded-xl border bg-background-light shadow-lg p-1">
                {sugg.map((l) => <button key={String(l.id)} type="button" onClick={() => guess(l)} className="block w-full text-left px-3 py-2 rounded-md hover:bg-accent hover:text-primary-foreground">{l.position ? "#" + l.position + " " : ""}{l.name}</button>)}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center">
            <p className={clsx("text-2xl font-bold", won ? "text-primary" : "text-destructive-light")}>{won ? "You got it in " + run.guesses.length + "!" : "The level was"}</p>
            <Link to="/list/$id" params={{ id: String(ans.id) }} className="text-3xl font-bold hover:text-primary">{ans.position ? "#" + ans.position + " - " : ""}{ans.name}</Link>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          {!run.over && <button type="button" onClick={() => setSt({ ...finish(false, run.guesses.length), run: { ...run, over: true, gaveUp: true } })} className="cursor-pointer transition-all hover:scale-105 hover:shadow-lg bg-secondary text-secondary-foreground hover:text-primary-foreground h-10 flex items-center gap-2 px-6 py-2 rounded-xl"><Flag className="w-4 h-4" />Give Up</button>}
          {run.over && run.mode === "practice" && <button type="button" onClick={() => { const a = ranked[Math.floor(Math.random() * ranked.length)]; setSt({ ...st, run: { mode: "practice", answer: a.id, guesses: [], over: false, gaveUp: false } }); }} className="cursor-pointer transition-all hover:scale-105 bg-primary text-primary-foreground hover:bg-accent h-10 px-6 py-2 rounded-xl font-semibold">Next Level</button>}
          <button type="button" className={MENU_BTN} onClick={() => setSt({ ...st, run: null })}>Return to Menu</button>
          {run.over && <button type="button" className={MENU_BTN} onClick={copyRound}>Copy Round Information</button>}
        </div>
        {run.guesses.length > 0 && (
          <div className="w-full overflow-x-auto">
            <div className="grid grid-cols-6 gap-2 min-w-[42rem] text-xs uppercase tracking-wider text-secondary-light mb-2">{["Level", "Placement", "Verifier", "Creator", "Points", "Tags"].map((h) => <div key={h} className="text-center">{h}</div>)}</div>
            <div className="flex flex-col gap-2 min-w-[42rem]">
              {run.guesses.slice().reverse().map((id) => { const g = lv(id); if (!g) return null; return (
                <div key={String(id)} className="grid grid-cols-6 gap-2">
                  {cmp(g).map((c) => <div key={c.k} className={clsx(CELL, c.ok === "y" ? "bg-[#5eb169] text-white" : c.ok === "c" ? "bg-[#d7a43c] text-black" : "bg-background-darker text-secondary-foreground")}>{c.v}{c.dir === "up" ? <ArrowUp className="w-4 h-4" /> : c.dir === "down" ? <ArrowDown className="w-4 h-4" /> : null}</div>)}
                </div>
              ); })}
            </div>
            <p className="text-xs text-secondary-light mt-3">Green: right. Yellow: close (placement within 2, points within 15, or some tags match). Arrows point to where the answer is: up means higher on the list.</p>
          </div>
        )}
      </div>
    </div>
  );
}
