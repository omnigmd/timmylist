import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "../lib/cn";
import { ProgressBar } from "../components/ui/progress";
import { get, type Level } from "../lib/api";
import { LevelHistory, LevelInfo, SaveButtons, Switch, gamePool, useSaved } from "../components/games";
import { toast } from "../components/Toaster";
import { Confirm } from "../components/SettingsDialog";

// AREDL's Extreme Demon Alphabet: beat a level starting with A, then B, then C... (letters with no level are skipped).
export const Route = createFileRoute("/games/alphabet")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmy Level Alphabet" }] }),
  component: Alphabet,
});

const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
type State = { on: boolean; i: number; cur: string | number | null; done: { l: string; id: string | number | null }[]; ex: number; duo?: boolean; legacy?: boolean };
const START: State = { on: false, i: 0, cur: null, done: [], ex: 0, duo: false, legacy: false };
const EX = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg h-10 px-6 py-2 font-semibold rounded-xl";

function Alphabet() {
  const all = Route.useLoaderData();
  const [s, setS] = useSaved<State>("alphabet", START);
  const [askReturn, setAskReturn] = useState(false);
  const pool = gamePool(all, s).filter((l) => l.position! > s.ex);
  const every = gamePool(all, { duo: true, legacy: true });
  const lv = (id: string | number | null) => every.find((l) => String(l.id) === String(id));
  const pick = (st: State, prev?: string | number | null): State => {
    const x = { ...st, done: st.done.slice() };
    while (x.i < LET.length) {
      const c = pool.filter((l) => l.name.trim().charAt(0).toUpperCase() === LET[x.i]);
      if (c.length) { const o = c.filter((l) => l.id !== prev); const from = o.length ? o : c; x.cur = from[Math.floor(Math.random() * from.length)].id; return x; }
      x.done.push({ l: LET[x.i], id: null }); x.i++;
    }
    x.cur = null; return x;
  };
  const running = s.on && s.i < LET.length;
  const start = () => !pool.length ? toast("There are no levels available to pick from.", "warn") : setS(s.i > 0 && s.i < LET.length && s.cur ? { ...s, on: true } : pick({ ...s, on: true, i: 0, done: [] }));
  const cur = lv(s.cur);
  const opts = [3, 5, 10].filter((n) => n < all.length);
  const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg";
  const clean = { ...START, ex: s.ex, duo: s.duo, legacy: s.legacy };
  const toMenu = () => { setS(clean); toast("Progress reset.", "warn"); };
  const restart = () => setS(pool.length ? pick({ ...clean, on: true }) : clean); // AREDL: a reset starts a new round right away
  const confirmReturn = askReturn && <Confirm title="Return to Menu" text="Returning to the menu will erase your current progress. Are you sure?" onConfirm={toMenu} onClose={() => setAskReturn(false)} />;
  const historyBox = <LevelHistory entries={s.done.flatMap((d) => { const l = lv(d.id); return l ? [{ level: l, percent: 100 }] : []; })} />;
  if (s.on && !running) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen pt-32 space-y-20">
        <div className="bg-background-light p-12 rounded-xl shadow-2xl text-center max-w-x3 mx-auto">
          <h1 className="text-6xl font-bold text-primary drop-shadow-lg">Congratulations!</h1>
          <p className="text-xl mt-4 text-foreground leading-relaxed">You have completed an entire Timmy Level Alphabet challenge!</p>
          <button type="button" onClick={() => setAskReturn(true)} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 mt-6 px-10 py-4 rounded-lg transition-transform text-lg font-semibold shadow-md">Return to Menu</button>
        </div>
        {historyBox}
        {confirmReturn}
      </div>
    );
  }
  if (running) {
    return (
      <div className="flex flex-col items-center mt-8 gap-4">
        <div className="bg-background-dark clamp-[px-2-28-clamp] rounded-xl shadow-lg text-center w-full lg:max-w-2/3 flex flex-col items-center gap-4">
          <div className="flex flex-col items-center justify-center w-full gap-4 mt-4">
            <div className="bg-background-light text-2xl font-bold px-12 py-3 rounded-lg shadow-md">Letter: {LET[s.i]}</div>
            <ProgressBar value={s.i + 1} max={LET.length + 1} height={16} className="w-7/8 bg-secondary-light/25" animate />
          </div>
          {cur ? <div className="flex flex-row items-center justify-center w-full grow mt-4 min-h-[15vh] lg:min-h-[30vh] gap-4"><LevelInfo level={cur} /></div> : <div className="min-h-[10vh] lg:min-h-[20vh]" />}
          <div className="flex justify-center mt-2">
            <button type="button" className={BTN + " bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 clamp-[px-6-12-clamp] clamp-[py-2-6-clamp] rounded-md clamp-[text-sm-lg-clamp] font-semibold"} onClick={() => { const st = { ...s, done: [...s.done, { l: LET[s.i], id: s.cur }], i: s.i + 1 }; setS(pick(st)); }}>Mark as Complete</button>
          </div>
          <div className="flex justify-center -mt-4"><SaveButtons name="alphabet" value={s} confirmReset onImport={(v) => setS(v)} onReset={restart} /></div>
          <div className="flex justify-center pt-1 mb-4"><button type="button" className={BTN + " text-primary-foreground h-10 bg-background-darker py-1 px-10 rounded-xl hover:bg-background-darker hover:text-white"} onClick={() => setAskReturn(true)}>Return to Menu</button></div>
        </div>
        {historyBox}
        {confirmReturn}
      </div>
    );
  }
  return (
    <div className="mt-8 lg:mt-10 flex items-start justify-center">
      <form id="start-alphabet" onSubmit={(e) => { e.preventDefault(); start(); }} className="bg-background-dark clamp-[py-12-28-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl lg:h-160 backdrop-blur-md">
        <h1 className="text-center mb-10 text-secondary-foreground text-5xl font-bold">TIMMY LEVEL<br />ALPHABET</h1>
        <div className="flex flex-col"><div role="radiogroup" className="flex flex-wrap justify-center gap-4 mb-6">
          {opts.map((n) => <button key={n} type="button" role="radio" aria-checked={s.ex === n} className={cn(EX, s.ex === n ? "bg-destructive-transparent text-white" : "bg-background-dark text-foreground hover:bg-destructive-transparent hover:text-white")} onClick={() => setS({ ...s, ex: s.ex === n ? 0 : n })}>Exclude Top {n}</button>)}
        </div></div>
        <div className="flex justify-center gap-8 mb-6">
          <Switch label="Include 2P (Duo) Levels" checked={!!s.duo} onChange={(v) => setS({ ...s, duo: v })} />
          <Switch label="Include Legacy Levels" checked={!!s.legacy} onChange={(v) => setS({ ...s, legacy: v })} />
        </div>
        <p className="text-center mb-10 text-secondary-light text-lg">Ready to tackle a level starting with &quot;A&quot;? Click start!</p>
        <div className="flex flex-col items-center gap-2">
          <button type="submit" className="cursor-pointer items-center whitespace-nowrap text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary hover:bg-accent h-10 px-4 flex justify-center disabled:cursor-not-allowed max-w-60 py-8 text-foreground font-semibold rounded-xl transition w-full"><p>{s.i > 0 && s.i < LET.length ? "CONTINUE" : "START"}</p></button>
          <div className="w-full max-w-lg -mt-2"><SaveButtons name="alphabet" value={s} empty={!s.done.length} onImport={(v) => setS(v)} onReset={() => setS(clean)} /></div>
        </div>
      </form>
    </div>
  );
}
