import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { GAME_INPUT, MENU_BTN, START_BTN, SaveButtons, Switch, Video, gamePool, inRange, rangeErrors, shuffle, useSaved, type RangeErrors } from "../components/games";
import { FieldLabel } from "../components/ui/form";
import { Confirm } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import { UserChip } from "../components/aredl";
import { CircleCheckBig } from "lucide-react";

// AREDL's Extreme Demon Roulette: get at least 1% on a random level, then 1% more than last time on the next one, until 100%.
export const Route = createFileRoute("/games/roulette")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmy Roulette" }] }),
  component: Roulette,
});

type Game = { order: (string | number)[]; history: { id: string | number; percent: number }[]; need: number; done: boolean; gaveUp: boolean; pct?: string } | null;

function Roulette() {
  const levels = Route.useLoaderData();
  // AREDL keeps these settings between games
  const [cfg, setCfg] = useSaved("roulette-settings", { start: "", end: "", duo: false, legacy: false });
  const [fe, setFe] = useState<RangeErrors>({});
  const [game, setGame] = useSaved<Game>("roulette", null);
  const pct = game?.pct ?? "", setPct = (v: string) => setGame((g) => (g ? { ...g, pct: v } : g)); // what you typed is kept with the round
  const [askReturn, setAskReturn] = useState(false);
  const every = gamePool(levels, { duo: true, legacy: true });
  const lv = (id: string | number) => every.find((l) => String(l.id) === String(id)) ?? levels.find((l) => String(l.id) === String(id));

  const deal = (pool: Level[]): Game => ({ order: shuffle(pool).map((l) => l.id), history: [], need: 1, done: false, gaveUp: false });
  const toMenu = () => { setGame(null); toast("Progress reset.", "warn"); };
  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <form className="bg-background-dark clamp-[py-6-24-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl lg:h-160 backdrop-blur-md" onSubmit={(e) => {
          e.preventDefault();
          const from = gamePool(levels, cfg), bad = rangeErrors(cfg.start, cfg.end, gamePool(levels, { duo: true, legacy: cfg.legacy }).length);
          setFe(bad ?? {}); if (bad) return;
          const pool = inRange(from, cfg.start, cfg.end);
          if (!pool.length) { toast("There are no levels available to pick from.", "warn"); return; }
          setGame(deal(pool));
        }}>
          <h1 className="text-center mb-6 text-secondary-foreground font-bold" style={{ fontSize: "3rem" }}>ROULETTE</h1>
          <p className="text-center mb-8 text-secondary-light text-lg">Select the level range to continue: (Leave empty for all levels)</p>
          <div className="flex gap-6 mb-6 justify-center">
            <div className="flex flex-col w-full max-w-xs"><FieldLabel htmlFor="rangeStart" label="Range Start" errors={fe.rangeStart} /><input id="rangeStart" className={GAME_INPUT} placeholder="Range Start" inputMode="numeric" value={cfg.start} onChange={(e) => setCfg({ ...cfg, start: e.target.value.replace(/\D/g, "") })} /></div>
            <div className="flex flex-col w-full max-w-xs"><FieldLabel htmlFor="rangeEnd" label="Range End" errors={fe.rangeEnd} /><input id="rangeEnd" className={GAME_INPUT} placeholder="Range End" inputMode="numeric" value={cfg.end} onChange={(e) => setCfg({ ...cfg, end: e.target.value.replace(/\D/g, "") })} /></div>
          </div>
          <div className="flex justify-center gap-8 mb-6">
            <Switch label="Include 2P (Duo) Levels" checked={cfg.duo} onChange={(v) => setCfg({ ...cfg, duo: v })} />
            <Switch label="Include Legacy Levels" checked={cfg.legacy} onChange={(v) => setCfg({ ...cfg, legacy: v })} />
          </div>
          <div className="flex flex-col items-center gap-6">
            <button type="submit" className={START_BTN}><p>START</p></button>
            <SaveButtons name="roulette" value={game} onImport={(v) => setGame(v)} onReset={() => setGame(null)} />
          </div>
        </form>
      </div>
    );
  }

  const cur = game.done ? null : lv(game.order[game.history.length]);
  const finished = game.done || !cur;
  const submit = () => {
    if (pct === "") return; // AREDL: nothing typed, nothing happens
    const n = parseInt(pct, 10);
    if (n < game.need) { toast("You must complete at least " + game.need + "% of the current level before moving on.", true); return; }
    const history = [...game.history, { id: cur!.id, percent: n }];
    setGame({ ...game, pct: "", history, need: n + 1, done: n >= 100 || history.length >= game.order.length });
  };
  const BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50";
  const historyBox = (
    <div className="w-full lg:w-1/2 clamp-[p-2-4-clamp] bg-background-dark rounded-xl shadow-md mx-auto">
      <h2 className="clamp-[text-2xl-3xl-clamp] font-bold text-center  text-foreground">Level History</h2>
      {game.history.length ? (
        <div className="space-y-2">
          {game.history.map((h, i) => { const l = lv(h.id); return (
            <div key={i} className="relative rounded-xl overflow-hidden clamp-[p-2-6-clamp] bg-black/20 ">
              {l?.thumbnail && <img className="absolute inset-0 w-full h-full object-cover" src={l.thumbnail} alt={"Thumbnail for level " + l.name} />}
              <div className="relative z-10 flex justify-between items-center h-full px-4">
                <div className="flex flex-col">
                  <h3 className="clamp-[text-sm-xl-clamp]! font-bold text-shadow-3">{l?.position ? "#" + l.position + " - " : ""}{l?.name ?? "Level"}</h3>
                  <p className="clamp-[text-xs-lg-clamp]! text-shadow-3">Completed: {h.percent}%</p>
                </div>
                <div className="relative inline-block w-max transition-transform align-middle">
                  <div className="absolute text-black blur-xs z-0" aria-hidden="true"><CircleCheckBig size={44} aria-hidden="true" /></div>
                  <div className="relative z-10 text-green-400"><CircleCheckBig size={40} aria-hidden="true" /></div>
                </div>
              </div>
            </div>
          ); })}
        </div>
      ) : <p className="text-center text-secondary-light italic text-lg">No levels have been completed yet.</p>}
    </div>
  );
  const confirmReturn = askReturn && <Confirm title="Return to Menu" text="Returning to the menu will erase your current round progress. Are you sure?" onConfirm={toMenu} onClose={() => setAskReturn(false)} />;
  if (finished) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen pt-32 space-y-20">
        <div className="bg-background-light p-12 rounded-xl shadow-2xl text-center max-w-x3 mx-auto">
          <h1 className="text-6xl font-bold text-primary drop-shadow-lg">Congratulations!</h1>
          <p className="text-xl mt-4 text-foreground leading-relaxed">You have conquered the Timmy Roulette!</p>
          <button type="button" onClick={() => setAskReturn(true)} className={BTN + " hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 mt-6 px-10 py-4 rounded-lg hover:brightness-110 transition-transform text-lg font-semibold shadow-md"}>Return to Menu</button>
        </div>
        {historyBox}
        {confirmReturn}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center mt-10 gap-4">
      <div className="bg-background-dark clamp-[p-6-12-clamp] clamp-[px-2-28-clamp] rounded-x1 shadow-lg text-center w-full lg:max-w-2/3 flex flex-col items-center">
        <div><h1 className="text-5xl font-bold text-center text-white">Current Level</h1></div>
        <div className="flex flex-col lg:flex-row w-full items-center justify-center">
          <div className="flex items-center justify-center w-full grow mt-8 min-h-[15vh] lg:min-h-[30vh]">
            <div className="w-3/5 flex justify-center"><Video id={cur!.youtube_id} title={cur!.name} text /></div>
            <div className="w-2/5 lg:w-1/3 text-left clamp-[ml-2-8-clamp]">
              <h2 className="clamp-[text-sm-3xl-clamp] font-semibold clamp-[mb-0-2-clamp] wrap-break-word max-w-xs">{cur!.position ? "#" + cur!.position : "Pending"}</h2>
              <h3 className="clamp-[text-base-3xl-clamp] font-medium text-foreground clamp-[mb-0-2-clamp] wrap-break-word max-w-xs">{cur!.name}</h3>
              <p className="text-input clamp-[text-xs-2xl-clamp] mb-2">({cur!.level_id ?? "Unknown"})</p>
              {(cur!.publisher || cur!.verifier) && <><p className="text-secondary-light clamp-[text-xs-lg-clamp]">{cur!.publisher ? "Published by:" : "Verified by:"}</p><UserChip name={(cur!.publisher || cur!.verifier)!} /></>}
            </div>
          </div>
          <div className="flex flex-col items-center justify-center lg:ml-auto lg:mr-6 space-y-4">
            <input className="p-4 ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-48 px-4 py-3 rounded-xl bg-black/20 text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-primary outline-none text-center text-base" placeholder={"AT LEAST " + game.need + "%"} inputMode="numeric" value={pct} onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setPct(v === "" ? "" : String(Math.min(100, Number(v)))); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
            <button type="button" onClick={submit} className={BTN + " transition-all hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-12 py-6 rounded-md text-lg font-semibold"}>Done</button>
          </div>
        </div>
        <div className="flex flex-col w-full"><div className="space-y-4" /></div>
        <div className="flex justify-center mt-auto"><SaveButtons name="roulette" value={game} confirmReset onImport={(v) => setGame(v)} onReset={() => { const pool = inRange(gamePool(levels, cfg), cfg.start, cfg.end); setGame(pool.length ? deal(pool) : null); }} /></div>
        <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setAskReturn(true)}>Return to Menu</button></div>
      </div>
      {historyBox}
      {confirmReturn}
    </div>
  );
}
