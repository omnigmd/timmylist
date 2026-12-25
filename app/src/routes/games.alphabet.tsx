import { createFileRoute, Link } from "@tanstack/react-router";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { MENU_BTN, START_BTN, SaveButtons, Switch, Video, useSaved } from "../components/games";
import { toast } from "../components/Toaster";
import { UserChip } from "../components/aredl";

// AREDL's Extreme Demon Alphabet: beat a level starting with A, then B, then C... (letters with no level are skipped).
export const Route = createFileRoute("/games/alphabet")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmy Level Alphabet" }] }),
  component: Alphabet,
});

const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
type State = { on: boolean; i: number; cur: string | number | null; done: { l: string; id: string | number | null }[]; ex: number; pending: boolean; plat: boolean };
const START: State = { on: false, i: 0, cur: null, done: [], ex: 0, pending: false, plat: false };
const EX = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg h-10 px-6 py-2 font-semibold rounded-xl";

function Alphabet() {
  const all = Route.useLoaderData();
  const [s, setS] = useSaved<State>("alphabet", START);
  const pool = all.filter((l) => (s.pending || !l.pending) && (s.plat || !l.platformer) && !(s.ex && l.position && l.position <= s.ex));
  const lv = (id: string | number | null) => all.find((l) => String(l.id) === String(id));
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
  const Card = (s.on ? "div" : "form") as "form";
  const cur = lv(s.cur);
  const opts = [3, 5, 10].filter((n) => n < all.length);
  return (
    // AREDL: the start screen is a form (START submits it); the game itself keeps the history panel below
    <div className={s.on ? "flex flex-col items-center mt-8 lg:mt-10 gap-4" : "mt-8 lg:mt-10 flex items-start justify-center"}>
      <Card id={s.on ? undefined : "start-alphabet"} onSubmit={s.on ? undefined : (e: React.FormEvent) => { e.preventDefault(); start(); }} className="bg-background-dark clamp-[py-12-28-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl lg:h-160 backdrop-blur-md">
        {!running && <h1 className="text-center mb-10 text-secondary-foreground text-5xl font-bold">TIMMY LEVEL<br />ALPHABET</h1>}
        {!s.on && (
          <>
            <div className="flex flex-col"><div role="radiogroup" className="flex flex-wrap justify-center gap-4 mb-6">
              {opts.map((n) => <button key={n} type="button" role="radio" aria-checked={s.ex === n} className={clsx(EX, s.ex === n ? "bg-destructive-transparent text-white" : "bg-background-dark text-foreground hover:bg-destructive-transparent hover:text-white")} onClick={() => setS({ ...s, ex: s.ex === n ? 0 : n })}>Exclude Top {n}</button>)}
            </div></div>
            <div className="flex justify-center gap-8 mb-6">
              <Switch label="Include Pending Levels" checked={s.pending} onChange={(v) => setS({ ...s, pending: v })} />
              <Switch label="Include Platformer Levels" checked={s.plat} onChange={(v) => setS({ ...s, plat: v })} />
            </div>
            <p className="text-center mb-10 text-secondary-light text-lg">Ready to tackle a level starting with &quot;A&quot;? Click start!</p>
            <div className="flex flex-col items-center gap-2"><button type="submit" className="cursor-pointer items-center whitespace-nowrap text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary hover:bg-accent h-10 px-4 flex justify-center disabled:cursor-not-allowed max-w-60 py-8 text-foreground font-semibold rounded-xl transition w-full"><p>{s.i > 0 && s.i < LET.length ? "CONTINUE" : "START"}</p></button>
              <div className="w-full max-w-lg -mt-2"><SaveButtons name="alphabet" value={s} empty={!s.on && !s.done.length} onImport={(v) => setS(v)} onReset={() => setS({ ...START, ex: s.ex, pending: s.pending, plat: s.plat })} /></div>
            </div>
          </>
        )}
        {s.on && s.i >= LET.length && (
          <>
            <p className="text-secondary-light text-lg mb-6">You finished the alphabet! {s.done.filter((d) => d.id).length} letters cleared.</p>
            <div className="flex flex-wrap justify-center gap-2">{LET.map((c) => { const d = s.done.find((x) => x.l === c); return <span key={c} className={clsx("size-10 rounded-lg flex items-center justify-center font-bold", d?.id ? "bg-primary text-primary-foreground" : "bg-background-darker text-secondary-light")}>{c}</span>; })}</div>
          </>
        )}
        {running && cur && (
          <>
            <div className="flex flex-col items-center gap-2 mb-4">
              <h1 className="text-5xl font-bold text-white">Letter: {LET[s.i]}</h1>
              <div className="relative overflow-hidden rounded shrink-0 bg-secondary-light w-full max-w-xl h-2.5"><div className="block bg-primary h-full transition-[width] duration-500" style={{ width: ((s.i + 1) / LET.length) * 100 + "%" }} /></div>
            </div>
            <div className="flex w-full items-center justify-center mt-6 clamp-[gap-2-8-clamp]">
              <div className="basis-3/5 min-w-0 flex justify-center"><Video id={cur.youtube_id} title={cur.name} fallback={cur.thumbnail} /></div>
              <div className="basis-2/5 min-w-0 text-left">
                <h2 className="clamp-[text-sm-3xl-clamp] font-semibold">{cur.position ? "#" + cur.position : "Pending"}</h2>
                <Link to="/list/$id" params={{ id: String(cur.id) }} className="block clamp-[text-base-3xl-clamp] font-medium text-foreground break-words hover:text-primary">{cur.name}</Link>
                <p className="text-input mb-2">({cur.level_id ?? cur.id})</p>
                {(cur.publisher || cur.verifier) && <><p className="text-secondary-light">Published by:</p><UserChip name={(cur.publisher || cur.verifier)!} /></>}
              </div>
            </div>
            <div className="flex justify-center gap-4 flex-wrap">
              <button type="button" className={START_BTN} onClick={() => { const st = { ...s, done: [...s.done, { l: LET[s.i], id: s.cur }], i: s.i + 1 }; setS(pick(st)); }}><p>Mark as Complete</p></button>
              <button type="button" className="mt-8 text-secondary-light hover:text-primary text-sm" onClick={() => setS(pick(s, s.cur))}>Reroll level</button>
            </div>
          </>
        )}
        {s.on && <div className="flex flex-col items-center w-full max-w-lg mx-auto">
          <SaveButtons name="alphabet" value={s} empty={!s.on && !s.done.length} onImport={(v) => setS(v)} onReset={() => setS({ ...START, ex: s.ex, pending: s.pending, plat: s.plat })} />
          {s.on && <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setS({ ...s, on: false })}>Return to Menu</button></div>}
        </div>}
      </Card>
      {s.on && (
        <div className="w-full lg:w-1/2 clamp-[p-2-4-clamp] bg-background-dark rounded-xl shadow-md mx-auto">
          <h2 className="clamp-[text-2xl-3xl-clamp] font-bold text-center  text-foreground">Level History</h2>
          {s.done.filter((d) => d.id).length ? (
            <div className="space-y-2">{s.done.filter((d) => d.id).slice().reverse().map((d) => { const l = lv(d.id); if (!l) return null; return (
              <div key={d.l} className="relative rounded-xl overflow-hidden clamp-[p-2-6-clamp] bg-black/20">
                {l.thumbnail && <img className="absolute inset-0 w-full h-full object-cover" src={l.thumbnail} alt="" />}
                <div className="relative z-10 flex justify-between items-center px-4"><h3 className="font-bold text-shadow-3 clamp-[text-sm-xl-clamp]"><span className="text-primary mr-3">{d.l}</span>{l.name}</h3><span className="font-bold text-shadow-3">{l.position ? "#" + l.position : ""}</span></div>
              </div>
            ); })}</div>
          ) : <p className="text-center text-secondary-light italic text-lg">No levels have been completed yet.</p>}
        </div>
      )}
    </div>
  );
}
