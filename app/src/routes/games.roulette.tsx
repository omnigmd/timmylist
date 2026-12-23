import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { GAME_INPUT, MENU_BTN, START_BTN, SaveButtons, Switch, Video, inRange, shuffle, useSaved } from "../components/games";
import { UserChip } from "../components/aredl";

// AREDL's Extreme Demon Roulette: get at least 1% on a random level, then 1% more than last time on the next one, until 100%.
export const Route = createFileRoute("/games/roulette")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmy Roulette" }] }),
  component: Roulette,
});

type Game = { order: (string | number)[]; history: { id: string | number; percent: number }[]; need: number; done: boolean; gaveUp: boolean } | null;

function Roulette() {
  const levels = Route.useLoaderData();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [pending, setPending] = useState(false);
  const [plat, setPlat] = useState(false);
  const [game, setGame] = useSaved<Game>("roulette", null);
  const [pct, setPct] = useState("");
  const [err, setErr] = useState("");
  const lv = (id: string | number) => levels.find((l) => String(l.id) === String(id));

  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <form className="bg-background-dark py-[clamp(1.5rem,-3rem+11.25vw,6rem)] px-[clamp(1.5rem,-4rem+13.75vw,7rem)] rounded-xl shadow-lg w-full max-w-7xl lg:h-160 backdrop-blur-md" onSubmit={(e) => {
          e.preventDefault();
          const pool = inRange(levels, start, end, { pending, platformer: plat });
          if (!pool.length) { setErr("No levels in that range."); return; }
          setErr(""); setGame({ order: shuffle(pool).map((l) => l.id), history: [], need: 1, done: false, gaveUp: false });
        }}>
          <h1 className="text-center mb-6 text-secondary-foreground font-bold" style={{ fontSize: "3rem" }}>ROULETTE</h1>
          <p className="text-center mb-8 text-secondary-light text-lg">Select the level range to continue: (Leave empty for all levels)</p>
          <div className="flex gap-6 mb-6 justify-center">
            <div className="flex flex-col w-full max-w-xs"><label htmlFor="rs">Range Start</label><input id="rs" className={GAME_INPUT} placeholder="Range Start" inputMode="numeric" value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="flex flex-col w-full max-w-xs"><label htmlFor="re">Range End</label><input id="re" className={GAME_INPUT} placeholder="Range End" inputMode="numeric" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          </div>
          <div className="flex justify-center gap-8 mb-6 flex-wrap">
            <Switch label="Include Pending Levels" checked={pending} onChange={setPending} />
            <Switch label="Include Platformer Levels" checked={plat} onChange={setPlat} />
          </div>
          {err && <p className="text-center text-destructive-light">{err}</p>}
          <div className="flex flex-col items-center gap-6">
            <button type="submit" className={START_BTN}><p>START</p></button>
            <SaveButtons value={game} onImport={(v) => setGame(v)} onReset={() => setGame(null)} />
          </div>
        </form>
      </div>
    );
  }

  const cur = game.done ? null : lv(game.order[game.history.length]);
  const finished = game.done || !cur;
  const submit = () => {
    const n = parseInt(pct, 10);
    if (isNaN(n) || n < game.need || n > 100) { setErr("Enter a percentage from " + game.need + "% to 100%."); return; }
    setErr(""); setPct("");
    const history = [...game.history, { id: cur!.id, percent: n }];
    setGame({ ...game, history, need: n + 1, done: n >= 100 || history.length >= game.order.length });
  };
  return (
    <div className="flex flex-col items-center mt-10 gap-4">
      <div className="bg-background-dark p-[clamp(1.5rem,3.75vw,3rem)] px-[clamp(0.5rem,-6rem+16.25vw,7rem)] rounded-xl shadow-lg text-center w-full lg:max-w-[80rem] flex flex-col items-center">
        <h1 className="text-5xl font-bold text-center text-white">{finished ? (game.gaveUp ? "You Gave Up" : "Roulette Complete!") : "Current Level"}</h1>
        {finished ? (
          <p className="text-secondary-light text-lg mt-6">You played {game.history.length} level{game.history.length === 1 ? "" : "s"}{game.history.length ? ", reaching " + game.history[game.history.length - 1].percent + "%" : ""}.</p>
        ) : (
          <div className="flex flex-col lg:flex-row w-full items-center justify-center gap-6 mt-8">
            <div className="flex items-center justify-center w-full grow min-h-[15vh] lg:min-h-[30vh] gap-[clamp(0.5rem,-1rem+3.75vw,2rem)]">
              <div className="basis-3/5 min-w-0 flex justify-center"><Video id={cur!.youtube_id} title={cur!.name} fallback={cur!.thumbnail} /></div>
              <div className="basis-2/5 min-w-0 text-left">
                <h2 className="text-[clamp(0.875rem,-0.501rem+3.44vw,2.25rem)] font-semibold break-words max-w-xs">{cur!.position ? "#" + cur!.position : "Pending"}</h2>
                <h3 className="text-[clamp(1rem,-0.252rem+3.13vw,2.25rem)] font-medium text-foreground break-words max-w-xs">{cur!.name}</h3>
                <p className="text-input text-[clamp(0.75rem,-0.25rem+2.5vw,1.75rem)] mb-2">({cur!.level_id ?? cur!.id})</p>
                {(cur!.publisher || cur!.verifier) && <><p className="text-secondary-light text-[clamp(0.75rem,0.374rem+0.94vw,1.125rem)]">{cur!.publisher ? "Published by:" : "Verified by:"}</p><UserChip name={(cur!.publisher || cur!.verifier)!} /></>}
              </div>
            </div>
            <div className="flex flex-col items-center justify-center shrink-0 space-y-4">
              <input className="p-4 w-48 px-4 py-3 rounded-xl bg-black/20 text-foreground placeholder:text-secondary-light focus:ring-2 focus:ring-primary outline-none text-center text-base" placeholder={"AT LEAST " + game.need + "%"} inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} aria-label="Your percentage" />
              <button type="button" onClick={submit} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap transition-all hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-12 py-6 rounded-md text-lg font-semibold">Done</button>
              <button type="button" onClick={() => setGame({ ...game, done: true, gaveUp: true })} className="text-secondary-light text-sm hover:text-destructive-light">Give up</button>
              {err && <p className="text-destructive-light text-sm">{err}</p>}
            </div>
          </div>
        )}
        <SaveButtons value={game} onImport={(v) => setGame(v)} onReset={() => setGame(null)} />
        <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setGame(null)}>Return to Menu</button></div>
      </div>
      <div className="w-full lg:w-1/2 p-[clamp(0.5rem,1.25vw,1rem)] bg-background-dark rounded-xl shadow-md mx-auto">
        <h2 className="text-[clamp(1.75rem,1.25rem+1.25vw,2.25rem)] font-bold text-center text-foreground mb-2">Level History</h2>
        {game.history.length ? (
          <div className="space-y-2">
            {game.history.slice().reverse().map((h, i) => { const l = lv(h.id); return (
              <div key={i} className="relative rounded-xl overflow-hidden p-[clamp(0.5rem,-0.5rem+2.5vw,1.5rem)] bg-black/20">
                {l?.thumbnail && <img className="absolute inset-0 w-full h-full object-cover" src={l.thumbnail} alt="" />}
                <div className="relative z-10 flex justify-between items-center h-full px-4">
                  <h3 className="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)] font-bold text-shadow-3">{l?.position ? "#" + l.position + " - " : ""}{l?.name ?? "Level"}</h3>
                  <span className={clsx("font-bold text-shadow-3 text-xl", h.percent >= 100 && "text-primary")}>{h.percent}%</span>
                </div>
              </div>
            ); })}
          </div>
        ) : <p className="text-center text-secondary-light italic text-lg">No levels have been completed yet.</p>}
      </div>
    </div>
  );
}
