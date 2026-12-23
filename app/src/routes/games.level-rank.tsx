import { ScrollView } from "../components/ui/scroll";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { GripVertical, X } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { MENU_BTN, START_BTN, SaveButtons, Video, shuffle, useSaved } from "../components/games";

// AREDL's Level Rank: put each level in the slot that matches its placement on the list.
export const Route = createFileRoute("/games/level-rank")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmylist Level Rank" }] }),
  component: LevelRank,
});

type Game = { pool: (string | number)[]; slots: (string | number | null)[]; checked: boolean } | null;
const ROW = "relative min-h-14 w-full min-w-0 overflow-hidden rounded-xl bg-black/20 text-left ring-2 transition-all hover:brightness-110 cursor-grab active:cursor-grabbing";
const SEC = "flex flex-col min-h-0 rounded-xl bg-black/20 p-3 max-h-[70vh] lg:max-h-none";

function LevelRank() {
  const levels = Route.useLoaderData().filter((l) => l.position && !l.platformer);
  const [game, setGame] = useSaved<Game>("level-rank", null);
  const [pick, setPick] = useState<string | number | null>(null);
  const [view, setView] = useState<string | number | null>(null);
  const lv = (id: string | number | null) => levels.find((l) => String(l.id) === String(id));
  const newGame = () => { const n = Math.min(15, levels.length); const p = shuffle(levels).slice(0, n); return { pool: p.map((l) => l.id), slots: p.map(() => null), checked: false }; };

  if (!game) {
    return (
      <div className="flex flex-col items-center mt-10 gap-4 px-2">
        <div className="bg-background-dark p-[clamp(1rem,2.5vw,2rem)] rounded-xl shadow-lg w-full max-w-7xl text-center">
          <h1 className="text-5xl font-bold text-center text-white">LEVEL RANK</h1>
          <p className="text-center my-4 text-lg text-secondary-light">Drag each level into the slot matching its placement on the list. You get {Math.min(15, levels.length)} random levels.</p>
          <div className="flex justify-center"><button type="button" className={START_BTN} disabled={levels.length < 2} onClick={() => setGame(newGame())}><p>START</p></button></div>
        </div>
      </div>
    );
  }

  const placed = new Set(game.slots.filter((x) => x != null).map(String));
  const left = game.pool.filter((id) => !placed.has(String(id)));
  const order = game.pool.map((id) => lv(id)!).filter(Boolean).sort((a, b) => a.position! - b.position!);
  const put = (slot: number, id: string | number) => {
    if (game.checked) return;
    const slots = game.slots.map((x) => (String(x) === String(id) ? null : x));
    slots[slot] = id; setGame({ ...game, slots }); setPick(null); setView(id);
  };
  const score = game.slots.filter((x, i) => x != null && String(x) === String(order[i]?.id)).length;
  const shown = lv(view ?? pick ?? left[0] ?? game.slots.find((x) => x != null) ?? null);
  const card = (id: string | number, extra?: React.ReactNode, ring?: string) => { const l = lv(id)!; return (
    <button type="button" draggable={!game.checked} onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(id)); setPick(id); }} onClick={() => { setPick(pick === id ? null : id); setView(id); }} className={clsx(ROW, ring ?? (pick === id ? "ring-primary" : "ring-transparent"))}>
      {l.thumbnail && <img className="absolute inset-0 h-full w-full object-cover pointer-events-none" src={l.thumbnail} alt="" />}
      <div className="absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/50" />
      <div className="relative z-10 flex min-h-14 items-center gap-3 px-4 py-3 pr-12">{extra ?? <GripVertical className="shrink-0 text-white/60" />}<div className="flex min-w-0 grow flex-col"><h3 className="truncate text-[clamp(0.875rem,0.623rem+0.63vw,1.125rem)] font-bold text-white text-shadow-3">{l.name}</h3></div></div>
    </button>
  ); };
  return (
    <div className="flex flex-col items-center mt-10 lg:mt-0 gap-4 px-2">
      <div className="bg-background-dark p-[clamp(1rem,2.5vw,2rem)] rounded-xl shadow-lg w-full max-w-[110rem] flex flex-col items-center lg:h-[calc(100vh-150px)]">
        <h1 className="text-5xl font-bold text-center text-white">LEVEL RANK</h1>
        <p className="text-center my-4 text-lg text-secondary-light">{game.checked ? "You placed " + score + " of " + order.length + " levels correctly." : "Drag each level into the slot matching its placement on the list (or click a level, then a slot)."}</p>
        <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:grid-rows-[minmax(0,1fr)] lg:min-h-0 lg:flex-1 gap-4">
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Levels</h2><span className="text-sm text-secondary-light">{left.length} left</span></div>
            <ScrollView className="grow"><div className="flex flex-col gap-2 p-1 pr-4">{left.map((id) => <div key={String(id)}>{card(id)}</div>)}{!left.length && !game.checked && <p className="text-secondary-light text-sm p-2">All placed! Check your answers.</p>}</div></ScrollView>
          </section>
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Placements</h2><span className="text-sm text-secondary-light">{placed.size} / {order.length}</span></div>
            <ScrollView className="grow"><div className="flex flex-col gap-2 p-1 pr-4">
              {order.map((target, i) => { const id = game.slots[i]; const ok = game.checked && id != null && String(id) === String(target.id);
                const tag = <span className={clsx("min-w-14 shrink-0 rounded-lg px-2 py-0.5 text-center font-bold tabular-nums", id != null ? "bg-black/55 text-white" : "bg-white/5 text-secondary-light")}>#{target.position}</span>;
                return (
                  <div key={i} className="group relative" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); put(i, e.dataTransfer.getData("text/plain")); }}>
                    {id != null ? (
                      <>
                        {card(id, tag, game.checked ? (ok ? "ring-confirm-light" : "ring-destructive-light") : "ring-primary")}
                        {!game.checked && <button type="button" aria-label="Take it out" onClick={() => setGame({ ...game, slots: game.slots.map((x, k) => (k === i ? null : x)) })} className="absolute right-3 top-1/2 z-20 -translate-y-1/2 cursor-pointer rounded-full bg-black/50 p-1 text-white/80 hover:bg-black/70 hover:text-white [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"><X className="w-4 h-4" /></button>}
                        {game.checked && !ok && <p className="text-xs text-secondary-light mt-1 ml-2">#{target.position} is {target.name}</p>}
                      </>
                    ) : (
                      <button type="button" onClick={() => { if (pick != null) put(i, pick); }} className={clsx("flex h-14 w-full min-w-0 items-center gap-3 rounded-xl border-2 border-dashed px-3.5 text-left text-sm text-secondary-light transition-colors", pick != null ? "border-primary/60 hover:bg-primary/10" : "border-white/20")}>{tag}</button>
                    )}
                  </div>
                );
              })}
            </div></ScrollView>
          </section>
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Video</h2></div>
            {shown && (
              <div className="flex flex-col gap-4">
                <Video id={shown.youtube_id} title={shown.name} fallback={shown.thumbnail} />
                <div className="px-1"><h3 className="text-[clamp(1rem,-0.252rem+3.13vw,2.25rem)] font-semibold text-foreground break-words">{shown.name}</h3><p className="text-input text-[clamp(0.75rem,0.374rem+0.94vw,1.125rem)]">ID: {shown.level_id ?? shown.id}</p></div>
              </div>
            )}
          </section>
        </div>
        <div className="flex justify-center mt-4">
          {game.checked ? <button type="button" className="inline-flex cursor-pointer items-center justify-center transition-all hover:scale-105 bg-primary text-primary-foreground hover:bg-accent h-12 px-10 rounded-xl font-semibold" onClick={() => setGame(newGame())}>PLAY AGAIN</button>
            : <button type="button" disabled={left.length > 0} className="inline-flex cursor-pointer items-center justify-center transition-all hover:scale-105 bg-primary text-primary-foreground hover:bg-accent h-12 px-10 rounded-xl font-semibold disabled:opacity-50 disabled:pointer-events-none" onClick={() => setGame({ ...game, checked: true })}>CHECK ANSWERS</button>}
        </div>
      </div>
      <div className="flex flex-col items-center">
        <SaveButtons value={game} onImport={(v) => setGame(v)} onReset={() => setGame(newGame())} />
        <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setGame(null)}>Return to Menu</button></div>
      </div>
    </div>
  );
}
