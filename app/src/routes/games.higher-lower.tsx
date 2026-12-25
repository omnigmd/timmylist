import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { useSaved, shuffle, MENU_BTN, START_BTN, Switch, SaveButtons } from "../components/games";
import { toast } from "../components/Toaster";

// AREDL's Higher or Lower: is the next level placed higher (harder) or lower than the one you know?
export const Route = createFileRoute("/games/higher-lower")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Higher or Lower" }] }),
  component: HigherLower,
});

type Game = { order: (string | number)[]; i: number; streak: number; over: boolean; reveal: null | "right" | "wrong" } | null;
const PILL = "rounded-full bg-white/6 px-3.5 py-1.25 text-center";
const PILL_K = "text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-secondary-light lg:text-xs";
const PILL_V = "mt-0.5 text-xl font-bold text-white lg:text-2xl";
const ROUND = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap transition-all hover:scale-105 hover:shadow-lg h-10 rounded-full border border-white/10 px-5 py-2 text-sm font-semibold uppercase tracking-[0.14em] text-white";

function Card({ l, tag, show }: { l: Level; tag: string; show: boolean }) {
  return (
    <div className="h-full border-r border-white/10 last:border-r-0">
      <div className="relative isolate h-full overflow-hidden bg-background-light">
        {l.thumbnail && <img className="absolute inset-0 h-full w-full object-cover" src={l.thumbnail} alt="" />}
        <div className="absolute inset-0 bg-linear-to-b from-black/10 via-black/25 to-black/75" />
        <div className="relative flex h-full flex-col justify-between p-5 lg:p-8">
          <div className="flex w-full justify-center"><span className="inline-flex rounded-full border border-white/12 bg-black/28 px-4 py-1.5 text-sm font-semibold tracking-[0.14em] text-white/95 shadow-[0_8px_18px_rgba(0,0,0,0.22)] backdrop-blur-sm lg:text-base">{tag}</span></div>
          <div className="space-y-3 max-w-[min(100%,28rem)]">
            <div>
              <p className="text-base font-semibold tracking-[0.18em] text-white/78 uppercase lg:text-lg">Placement</p>
              <h2 className="mt-1 font-black leading-none text-white text-shadow-3 tabular-nums clamp-[text-3xl-5xl-clamp]">{show ? "#" + l.position : "???"}</h2>
            </div>
            <h3 className="clamp-[text-2xl-5xl-clamp] font-bold text-white text-shadow-3 leading-tight break-words">{l.name}</h3>
          </div>
        </div>
      </div>
    </div>
  );
}

function HigherLower() {
  const all = Route.useLoaderData();
  const [plat, setPlat] = useState(false);
  const [game, setGame] = useSaved<Game>("higher-lower", null);
  const [best, setBest] = useSaved<number>("higher-lower-best", 0);
  const levels = all.filter((l) => l.position && (plat || !l.platformer));
  const lv = (id: string | number) => all.find((l) => String(l.id) === String(id))!;

  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <div className="bg-background-dark clamp-[py-6-24-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl text-center">
          <h1 className="text-center mb-6 text-secondary-foreground font-bold">HIGHER OR LOWER</h1>
          <p className="text-center mb-8 text-secondary-light text-lg">Is the next level placed higher or lower on the list than the one you know? See how long a streak you can get.</p>
          <div className="flex justify-center mb-6"><Switch label="Include Platformer Levels" checked={plat} onChange={setPlat} /></div>
          <div className="flex flex-col items-center"><button type="button" className={START_BTN} onClick={() => { if (levels.length < 2) { toast("At least two eligible levels are required to start a Higher or Lower run.", "warn"); return; } setGame({ order: shuffle(levels).map((l) => l.id), i: 0, streak: 0, over: false, reveal: null }); }}><p>START</p></button>
            <div className="mt-6"><SaveButtons name="higher-lower" value={game} emptyMsg="There is no Higher or Lower progress to export." onImport={(v) => setGame(v)} onReset={() => setGame(null)} /></div></div>
          {best > 0 && <p className="mt-6 text-secondary-light">Best streak: <span className="text-white font-bold">{best}</span></p>}
        </div>
      </div>
    );
  }

  const a = lv(game.order[game.i]), b = lv(game.order[game.i + 1]);
  const remaining = game.order.length - game.i - 1;
  const guess = (higher: boolean) => {
    if (game.reveal || !b) return;
    const ok = higher ? b.position! < a.position! : b.position! > a.position!;
    const streak = ok ? game.streak + 1 : game.streak;
    if (streak > best) setBest(streak);
    setGame({ ...game, streak, reveal: ok ? "right" : "wrong" });
    setTimeout(() => setGame((g) => (g ? (ok && g.i + 2 < g.order.length ? { ...g, i: g.i + 1, reveal: null } : { ...g, over: true }) : g)), 1300);
  };
  return (
    <div className="mt-4 flex flex-col items-center gap-4 pb-20">
      <div className="w-full max-w-[150rem] px-2 lg:px-4">
        <div className="mb-2.5 flex flex-col items-center justify-center gap-0.5 rounded-full border border-white/10 bg-background-dark/70 px-3 py-1.25 shadow-lg backdrop-blur-sm lg:px-4">
          <div className="flex flex-wrap items-center justify-center gap-3 lg:gap-4">
            <div className={PILL}><p className={PILL_K}>Streak</p><p className={PILL_V}>{game.streak}</p></div>
            <div className={PILL}><p className={PILL_K}>Best</p><p className={PILL_V}>{best}</p></div>
            <div className={PILL}><p className={PILL_K}>Remaining</p><p className={PILL_V}>{remaining}</p></div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-px">
            <button type="button" className={clsx(ROUND, "bg-destructive-transparent hover:brightness-110")} onClick={() => setGame({ order: shuffle(levels).map((l) => l.id), i: 0, streak: 0, over: false, reveal: null })}>Reset</button>
            <button type="button" className={clsx(ROUND, "bg-white/6 hover:bg-white/10")} onClick={() => setGame(null)}>Return to Menu</button>
          </div>
        </div>
        <div className="overflow-hidden rounded-4xl border border-white/10 bg-background-dark shadow-2xl">
          <div className="grid grid-cols-2 h-[50vh] min-h-94 lg:h-[60vh]">
            <Card l={a} tag="KNOWN" show />
            {b ? <Card l={b} tag="GUESS" show={!!game.reveal || game.over} /> : <div className="h-full bg-background-darker" />}
          </div>
        </div>
        <div className="mt-2 flex flex-col items-center gap-2">
          <div className="flex min-h-13 items-center justify-center text-center sm:min-h-14">
            <p className={clsx("translate-y-1 text-center text-[1.12rem] font-semibold lg:text-[1.48rem]", game.reveal === "right" ? "text-[#68bb73]" : game.reveal === "wrong" || game.over ? "text-[#cf6c86]" : "text-white/92")}>
              {game.over ? (game.reveal === "right" ? "You went through the whole list! Streak: " + game.streak : "Game over! Your streak was " + game.streak + ".") : game.reveal === "right" ? "Correct!" : game.reveal === "wrong" ? "Wrong!" : b ? b.name + "'s placement is..." : ""}
            </p>
          </div>
          {game.over ? (
            <button type="button" className={START_BTN} onClick={() => setGame({ order: shuffle(levels).map((l) => l.id), i: 0, streak: 0, over: false, reveal: null })}><p>PLAY AGAIN</p></button>
          ) : (
            <div className="flex flex-wrap justify-center gap-5">
              <button type="button" disabled={!!game.reveal} onClick={() => guess(true)} className="inline-flex cursor-pointer items-center justify-center min-w-[16.4rem] rounded-full border-4 px-[2.45rem] py-[1.45rem] shadow-[0_16px_32px_rgba(0,0,0,0.38)] transition-all duration-300 hover:scale-[1.03] border-[#4d9157] bg-[#5eb169] text-white hover:bg-[#68bb73] disabled:opacity-60"><span className="block text-[2.32rem] font-black leading-none tracking-[0.08em] text-white [text-shadow:0_3px_10px_rgba(0,0,0,0.34)]">HIGHER</span></button>
              <button type="button" disabled={!!game.reveal} onClick={() => guess(false)} className="inline-flex cursor-pointer items-center justify-center min-w-[16.4rem] rounded-full border-4 px-[2.45rem] py-[1.45rem] shadow-[0_16px_32px_rgba(0,0,0,0.38)] transition-all duration-300 hover:scale-[1.03] border-[#9f4d63] bg-[#c5617c] text-white hover:bg-[#cf6c86] disabled:opacity-60"><span className="block text-[2.32rem] font-black leading-none tracking-[0.08em] text-white [text-shadow:0_3px_10px_rgba(0,0,0,0.34)]">LOWER</span></button>
            </div>
          )}
          <div className="mt-4"><button type="button" className={MENU_BTN} onClick={() => setGame(null)}>Return to Menu</button></div>
        </div>
      </div>
    </div>
  );
}
