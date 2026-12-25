import { ScrollView } from "../components/ui/scroll";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheckBig, CircleX, GripVertical, X } from "lucide-react";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { MENU_BTN, SaveButtons, Video, shuffle, useSaved } from "../components/games";

// AREDL's Level Rank: put each level in the slot that matches its placement on the list.
export const Route = createFileRoute("/games/level-rank")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Timmylist Level Rank" }] }),
  component: LevelRank,
});

type Game = { pool: (string | number)[]; slots: (string | number | null)[]; checked: boolean } | null;
const ROW = "relative min-h-14 w-full min-w-0 overflow-hidden rounded-xl bg-black/20 text-left ring-2 transition-all hover:brightness-110";
const SEC = "flex flex-col min-h-0 rounded-xl bg-black/20 p-3 max-h-[70vh] lg:max-h-none";

function LevelRank() {
  const levels = Route.useLoaderData().filter((l) => l.position && !l.platformer);
  const [game, setGame] = useSaved<Game>("level-rank", null);
  const [pick, setPick] = useState<string | number | null>(null);
  const [view, setView] = useState<string | number | null>(null);
  const lv = (id: string | number | null) => levels.find((l) => String(l.id) === String(id));
  const newGame = () => { const n = Math.min(15, levels.length); const p = shuffle(levels).slice(0, n); return { pool: p.map((l) => l.id), slots: p.map(() => null), checked: false }; };

  // AREDL has no start screen: a round is dealt as soon as you open the game
  useEffect(() => { if (!game && levels.length >= 2) setGame(newGame()); }, [game, levels.length]);
  if (!game) return null;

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
  const card = (id: string | number, extra?: React.ReactNode, ring?: string, sub?: string, icon?: React.ReactNode) => { const l = lv(id)!; return (
    <button type="button" draggable={!game.checked} onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(id)); setPick(id); }} onClick={() => { setPick(pick === id ? null : id); setView(id); }} className={clsx(ROW, !game.checked && "cursor-grab active:cursor-grabbing", ring ?? (pick === id ? "ring-primary" : "ring-transparent"))}>
      {l.thumbnail && <img alt={"Thumbnail for level " + l.name} className="absolute inset-0 h-full w-full object-cover pointer-events-none" draggable={false} src={l.thumbnail} />}
      <div className="absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/50" />
      <div className="relative z-10 flex min-h-14 items-center gap-3 px-4 py-3">{extra ?? <GripVertical className="shrink-0 text-white/60" />}<div className="flex min-w-0 grow flex-col"><h3 className="truncate clamp-[text-sm-lg-clamp]! font-bold text-white text-shadow-3">{l.name}</h3>{sub && <p className="clamp-[text-xs-base-clamp]! text-white/85 text-shadow-3">{sub}</p>}</div>{icon}</div>
    </button>
  ); };
  return (
    <div className="flex flex-col items-center mt-10 lg:mt-0 gap-4 px-2">
      <div className="bg-background-dark clamp-[p-4-8-clamp] rounded-xl shadow-lg w-full max-w-[110rem] flex flex-col items-center lg:h-[calc(100vh-150px)]">
        <h1 className="text-5xl font-bold text-center text-white">LEVEL RANK</h1>
        <p className={game.checked ? "text-center my-4 text-lg font-bold text-amber-200" : "text-center my-4 text-lg text-secondary-light"}>{game.checked ? "You placed " + score + "/" + order.length + " levels in the correct slot." : "Drag each level into the slot matching its placement on the list, or select a level and click an empty slot."}</p>
        <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:grid-rows-[minmax(0,1fr)] lg:min-h-0 lg:flex-1 gap-4">
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Levels</h2><span className="text-sm text-secondary-light">{left.length} left</span></div>
            <ScrollView root="relative flex flex-col grow min-h-0 overflow-hidden" className="px-0"><div className="flex flex-col gap-2 p-1 pr-4">{left.map((id) => <div key={String(id)}>{card(id)}</div>)}</div></ScrollView>
          </section>
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Placements</h2><span className="text-sm text-secondary-light">{placed.size} / {order.length}</span></div>
            <ScrollView root="relative flex flex-col grow min-h-0 overflow-hidden" className="px-0"><div className="flex flex-col gap-2 p-1 pr-4">
              {order.map((target, i) => { const id = game.slots[i]; const ok = game.checked && id != null && String(id) === String(target.id);
                const tag = <span className={clsx("min-w-14 shrink-0 rounded-lg px-2 py-0.5 text-center font-bold tabular-nums", id != null ? "bg-black/55 text-white" : "bg-white/5 text-secondary-light")}>#{target.position}</span>;
                return (
                  <div key={i} className="group relative" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); put(i, e.dataTransfer.getData("text/plain")); }}>
                    {id != null ? (
                      <>
                        {card(id, tag, game.checked ? (ok ? "ring-confirm" : "ring-destructive") : "ring-primary", game.checked && !ok ? "Actually #" + lv(id)?.position : undefined, game.checked ? (ok ? <CircleCheckBig size={28} className="shrink-0 text-green-400" /> : <CircleX size={28} className="shrink-0 text-red-400" />) : undefined)}
                        {!game.checked && <button type="button" aria-label="Remove from slot" title="Remove from slot" onClick={() => setGame({ ...game, slots: game.slots.map((x, k) => (k === i ? null : x)) })} className="absolute right-3 top-1/2 z-20 -translate-y-1/2 cursor-pointer rounded-full bg-black/50 p-1 text-white/80 transition-opacity hover:bg-black/70 hover:text-white focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"><X className="w-4 h-4" /></button>}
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
                <div className="px-1"><h3 className="clamp-[text-base-3xl-clamp] font-semibold text-foreground wrap-break-word">{game.checked ? "#" + shown.position + " - " + shown.name : shown.name}</h3><p className="text-input clamp-[text-xs-lg-clamp]">ID: {shown.level_id ?? shown.id}</p></div>
              </div>
            )}
          </section>
        </div>
        <div className="flex justify-center mt-4">
          {game.checked ? <button type="button" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 py-2 px-10 rounded-lg font-semibold" onClick={() => setGame(newGame())}>Play Again</button>
            : <button disabled={left.length > 0} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 py-2 px-10 rounded-lg font-semibold" onClick={() => setGame({ ...game, checked: true })}>Submit</button>}
        </div>
      </div>
      <div className="flex flex-col items-center">
        <div className="flex justify-center"><SaveButtons name="level-rank" value={game} onImport={(v) => setGame(v)} onReset={() => setGame(newGame())} /></div>
        <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setGame(newGame())}>Return to Menu</button></div>
      </div>
    </div>
  );
}
