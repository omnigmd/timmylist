import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheckBig, CircleX, GripVertical, Timer, Trophy, X } from "lucide-react";
import { cn } from "../lib/cn";
import { get, type Level, type Profile } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { NumberField, SubscribeButton } from "../components/ui/form";
import { Confirm } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import { VideoPlayer } from "../components/VideoPlayer";
import { RANGE_BOX, SaveButtons, Switch, inRange, outOfRange, rangeBox, savedNumber, shuffle, useSaved } from "../components/games";
import { meta } from "../lib/meta";

// AREDL's Level Rank: put each level in the slot that matches its placement on the list.
export const Route = createFileRoute("/games/level-rank")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: meta({ title: "Timmylist Level Rank" }) }),
  component: LevelRank,
});

type Game = { pool: (string | number)[]; slots: (string | number | null)[]; checked: boolean; elapsed?: number; newPb?: boolean } | null;
type Settings = { start: number | string | null; end: number | string | null; count: number | string; only: boolean; timer: boolean };
const schema = z.object({
  rangeStart: rangeBox("Range start"), rangeEnd: rangeBox("Range end", 2),
  levelCount: z.number().min(2, "Level count must be at least 2").max(9999), onlyCompleted: z.boolean(), showTimer: z.boolean(),
});
const DRAG = "application/x-level-rank-id";
const SEC = "flex flex-col min-h-0 rounded-xl bg-black/20 p-3 max-h-[70vh] lg:max-h-none";
// AREDL credits the original Level Rank game to these two players
const ORIGINAL_BY = ["Damianovich", "Stormzy"];

// AREDL's round clock: mm:ss (h:mm:ss past an hour), each digit in its own 1ch box so it doesn't jiggle
function fmtDuration(ms: number) {
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = String(t % 60).padStart(2, "0");
  return h > 0 ? h + ":" + String(m).padStart(2, "0") + ":" + s : String(m).padStart(2, "0") + ":" + s;
}
function Duration({ ms }: { ms: number }) {
  return <span>{[...fmtDuration(ms)].map((c, i) => (/\d/.test(c) ? <span key={i} className="inline-block w-[1ch] text-center text-foreground">{c}</span> : <span key={i} className="text-foreground">{c}</span>))}</span>;
}

type CardProps = { level: Level; selected: boolean; result?: "correct" | "wrong"; badge?: React.ReactNode; reserve?: boolean; onClick: () => void; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void };
function LevelCard({ level, selected, result, badge, reserve, onClick, ...drag }: CardProps) {
  return (
    <button type="button" onClick={onClick} {...drag} className={cn("relative min-h-14 w-full min-w-0 overflow-hidden rounded-xl bg-black/20 text-left ring-2 transition-all hover:brightness-110", drag.draggable && "cursor-grab active:cursor-grabbing", result === "correct" ? "ring-confirm" : result === "wrong" ? "ring-destructive" : selected ? "ring-primary" : "ring-transparent")}>
      {level.thumbnail && <img src={level.thumbnail} alt={"Thumbnail for level " + level.name} className="absolute inset-0 h-full w-full object-cover pointer-events-none" draggable={false} />}
      <div className="absolute inset-0 bg-linear-to-r from-black/70 via-black/40 to-black/50" />
      <div className={cn("relative z-10 flex min-h-14 items-center gap-3 py-3", reserve ? "pl-4 pr-12" : "px-4")}>
        {badge}
        {!badge && drag.draggable && <GripVertical size={18} className="shrink-0 text-white/60" />}
        <div className="flex min-w-0 grow flex-col">
          <h3 className="truncate clamp-[text-sm-lg-clamp]! font-bold text-white text-shadow-3">{level.name}</h3>
          {result === "wrong" && <p className="clamp-[text-xs-base-clamp]! text-white/85 text-shadow-3">Actually #{level.position}</p>}
        </div>
        {result === "correct" && <CircleCheckBig size={28} className="shrink-0 text-green-400" />}
        {result === "wrong" && <CircleX size={28} className="shrink-0 text-red-400" />}
      </div>
    </button>
  );
}

function PositionBadge({ position, filled }: { position: number; filled?: boolean }) {
  return <span className={cn("min-w-14 shrink-0 rounded-lg px-2 py-0.5 text-center font-bold tabular-nums", filled ? "bg-black/55 text-white" : "bg-white/5 text-secondary-light")}>#{position}</span>;
}

function PlacementSlot({ position, level, selected, result, disabled, placeLabel, onPlaceSelected, onSelect, onRemove, onDrop, dragProps }: {
  position: number; level?: Level; selected: boolean; result?: "correct" | "wrong"; disabled: boolean; placeLabel?: string;
  onPlaceSelected: () => void; onSelect: () => void; onRemove: () => void; onDrop: (e: React.DragEvent) => void; dragProps: Pick<CardProps, "draggable" | "onDragStart">;
}) {
  const [over, setOver] = useState(false);
  return (
    <div className="group relative"
      onDragOver={(e) => { if (disabled) return; e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { if (disabled) return; e.stopPropagation(); setOver(false); onDrop(e); }}>
      {level ? (
        <>
          <LevelCard level={level} selected={selected || over} result={result} badge={<PositionBadge position={position} filled />} reserve={!disabled} onClick={onSelect} {...dragProps} />
          {!disabled && <button type="button" aria-label="Remove from slot" title="Remove from slot" onClick={onRemove} className="absolute right-3 top-1/2 z-20 -translate-y-1/2 cursor-pointer rounded-full bg-black/50 p-1 text-white/80 transition-opacity hover:bg-black/70 hover:text-white focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"><X size={16} /></button>}
        </>
      ) : (
        <button type="button" aria-disabled={disabled || !placeLabel} onClick={() => { if (placeLabel) onPlaceSelected(); }}
          className={cn("flex h-14 w-full min-w-0 items-center gap-3 rounded-xl border-2 border-dashed px-3.5 text-left text-sm transition-colors", over ? "border-primary bg-primary/10 text-foreground" : "border-white/20 text-secondary-light", placeLabel && "cursor-pointer hover:border-primary hover:text-foreground")}>
          <PositionBadge position={position} />
          {placeLabel && <span className="truncate opacity-0 transition-opacity group-hover:opacity-100">{placeLabel}</span>}
        </button>
      )}
    </div>
  );
}

function LevelRank() {
  const all = Route.useLoaderData();
  const levels = all.filter((l) => l.position && !l.platformer && !l.pending);
  const A = useAuth();
  const [game, setGame] = useSaved<Game>("level-rank", null);
  const [cfg, setCfg] = useSaved<Settings>("level-rank-settings", { start: null, end: null, count: 15, only: false, timer: false });
  const [pbs, setPbs] = useSaved<Record<string, number>>("level-rank-pb", {});
  // the level that is selected: it shows its video and goes into the slot you click (AREDL starts on the first one)
  const [pick, setPick] = useState<string | number | null>(null);
  const [askReturn, setAskReturn] = useState(false);
  const [done, setDone] = useState<Set<string> | null>(null);
  const lv = (id: string | number | null) => levels.find((l) => String(l.id) === String(id));
  const signedIn = !!(A.user && A.profile);
  // "Only Completed Levels" needs the player's records
  useEffect(() => { if (!signedIn || !A.profile?.username) { setDone(null); return; } get<Profile>("/users/" + encodeURIComponent(A.profile.username) + "?list=all").then((p) => setDone(new Set(p.records.map((r) => String(r.level?.id)).concat(p.created?.map((c) => String(c.id)) ?? []))), () => setDone(new Set())); }, [signedIn, A.profile?.username]);
  const maxPos = levels.reduce((m, l) => Math.max(m, l.position || 0), 0);
  // only what you have beaten, when that is switched on (it needs an account)
  const pool = (c: Settings) => inRange(levels, savedNumber(c.start), savedNumber(c.end)).filter((l) => !c.only || !signedIn || (done?.has(String(l.id)) ?? false));
  const deal = (c: Settings) => { const p = pool(c), n = Math.min(savedNumber(c.count) ?? p.length, p.length), pick2 = shuffle(p).slice(0, n); return { pool: pick2.map((l) => l.id), slots: pick2.map(() => null), checked: false, elapsed: 0 }; };
  // AREDL starts on 15 levels, which it has plenty of; ours never asks for more than there are
  const count = savedNumber(cfg.count) ?? 15;
  const form = useForm({
    defaultValues: { rangeStart: savedNumber(cfg.start), rangeEnd: savedNumber(cfg.end), levelCount: levels.length >= 2 ? Math.min(count, levels.length) : count, onlyCompleted: signedIn && cfg.only, showTimer: cfg.timer } as { rangeStart: number | null; rangeEnd: number | null; levelCount: number; onlyCompleted: boolean; showTimer: boolean },
    validators: { onChange: schema, onSubmit: schema },
    onSubmit: ({ value: v, formApi }) => {
      const bad = outOfRange(v.rangeStart, v.rangeEnd, maxPos);
      if (bad) { formApi.setErrorMap({ onSubmit: { fields: bad } } as never); return; }
      if (v.rangeStart != null && v.rangeEnd != null && Math.abs(v.rangeEnd - v.rangeStart) + 1 < v.levelCount) { toast("Range must be at least " + v.levelCount + " levels wide.", true); return; }
      const c: Settings = { start: v.rangeStart, end: v.rangeEnd, count: v.levelCount, only: v.onlyCompleted, timer: v.showTimer };
      if (pool(c).length < v.levelCount) { toast("There are not enough levels that match your settings to start the game. Please adjust your settings and try again.", true); return; }
      if (v.rangeStart != null && v.rangeEnd != null && v.rangeEnd < v.rangeStart) { c.start = v.rangeEnd; c.end = v.rangeStart; }
      setCfg(c); setGame(deal(c));
    },
  });
  // AREDL: the clock runs while the round is open in a visible tab, and is saved with the round
  const running = !!game && !game.checked && game.pool.length > 0;
  const last = useRef<number | null>(null);
  const flush = () => { if (last.current == null) return; const now = performance.now(), add = now - last.current; last.current = now; setGame((g) => (g && !g.checked ? { ...g, elapsed: (g.elapsed || 0) + add } : g)); };
  useEffect(() => {
    if (!running) return;
    last.current = performance.now();
    const t = setInterval(() => { if (!document.hidden) flush(); }, 1000);
    const vis = () => { if (document.hidden) flush(); else last.current = performance.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); if (!document.hidden) flush(); last.current = null; };
  }, [running]);

  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <form id="start-level-rank" className="bg-background-dark clamp-[py-6-12-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl lg:min-h-160 flex flex-col justify-center backdrop-blur-md" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
          <h1 className="text-center mb-2 text-secondary-foreground font-bold" style={{ fontSize: "3rem" }}>LEVEL RANK</h1>
          <p className="text-center mb-1 text-secondary-light text-lg">Rank an assortment of levels based on difficulty.</p>
          <div className="text-center mb-6 text-secondary-light text-lg">
            Original by{" "}
            {ORIGINAL_BY.map((n, i) => (
              <span key={n} className="text-secondary-light">
                <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className="group rounded-sm px-1 text-secondary-light bg-background-light"><p>{n}</p></div></div>
                {i < ORIGINAL_BY.length - 1 ? " & " : ""}
              </span>
            ))}
          </div>
          <p className="text-center text-secondary-light text-lg">Select the level range to continue:</p>
          <p className="text-center mb-6 text-secondary-light italic">(Leave empty for all levels)</p>
          <div className="flex gap-6 mb-3 justify-center">
            <form.Field name="rangeStart">{(f) => <NumberField f={f} label="Range Start" placeholder="Range Start" className={RANGE_BOX} wrapper="w-full max-w-xs" />}</form.Field>
            <form.Field name="rangeEnd">{(f) => <NumberField f={f} label="Range End" placeholder="Range End" className={RANGE_BOX} wrapper="w-full max-w-xs" />}</form.Field>
          </div>
          <div className="flex gap-6 mb-4 justify-center">
            <form.Field name="levelCount">{(f) => <NumberField f={f} label="Level Count" placeholder="Level Count" className={RANGE_BOX} wrapper="w-full max-w-xs" />}</form.Field>
          </div>
          <div className="flex justify-center gap-8 mb-4">
            <form.Field name="onlyCompleted">{(f) => <Switch label="Only Completed Levels" checked={signedIn && f.state.value} disabled={!signedIn} onChange={f.handleChange} />}</form.Field>
            <form.Field name="showTimer">{(f) => <Switch label="Enable Round Timer" checked={f.state.value} onChange={f.handleChange} />}</form.Field>
          </div>
          <div className="flex flex-col items-center gap-6"><SubscribeButton form={form} label="START" className="max-w-60 py-9 font-semibold rounded-xl w-full mt-2" /></div>
        </form>
      </div>
    );
  }

  // AREDL keeps the faster of the current and the imported personal bests, and never clears them on a reset
  const load = (v: { currentGameState?: Game; personalBests?: Record<string, number>; settings?: Settings; pool?: unknown }) => {
    const g = (v.currentGameState ?? v) as Game;
    if (!g || !Array.isArray(g.pool) || !Array.isArray(g.slots)) throw new Error("not a Level Rank save");
    const best = { ...pbs }; for (const [n, t] of Object.entries(v.personalBests ?? {})) if (typeof t === "number" && (best[n] === undefined || t < best[n])) best[n] = t;
    setPbs(best); if (v.settings) setCfg(v.settings); setGame(g);
  };
  const same = (a: unknown, b: unknown) => a != null && b != null && String(a) === String(b);
  const placed = new Set(game.slots.filter((x) => x != null).map(String));
  const left = game.pool.filter((id) => !placed.has(String(id)) && lv(id));
  const order = game.pool.map((id) => lv(id)!).filter(Boolean).sort((a, b) => a.position! - b.position!);
  // falls back to the first level when the selection is from an earlier round
  const chosen = game.pool.find((id) => same(id, pick) && lv(id)) ?? game.pool.find((id) => lv(id)) ?? null;
  const shown = lv(chosen), canPlace = !game.checked && chosen != null && !placed.has(String(chosen));
  // AREDL: a level already in that slot swaps places with the dragged one, or goes back to the pool if the dragged one came from there
  const put = (id: string | number, slot: number) => {
    if (game.checked) return;
    const slots = game.slots.slice(), from = slots.findIndex((x) => same(x, id));
    if (from === slot) return;
    const inSlot = slots[slot]; if (from !== -1) slots[from] = inSlot; slots[slot] = id;
    setGame((g) => (g ? { ...g, slots } : g));
    if (from === -1) setPick(inSlot ?? left.find((x) => !same(x, id)) ?? id); // on to the next level that still needs a slot
  };
  const unplace = (id: string | number) => setGame((g) => (g ? { ...g, slots: g.slots.map((x) => (same(x, id) ? null : x)) } : g));
  const dragged = (e: React.DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData(DRAG); return game.pool.find((x) => same(x, id)); };
  const dragProps = (id: string | number) => (game.checked ? {} : { draggable: true, onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(DRAG, String(id)); e.dataTransfer.effectAllowed = "move"; } });
  const score = game.slots.filter((x, i) => x != null && String(x) === String(order[i]?.id)).length;
  const perfect = game.checked && score === order.length;
  // AREDL: a perfect round faster than the saved time for this many levels becomes the new personal best
  const submit = () => { flush(); setGame((g) => { if (!g) return g; const t = g.elapsed || 0, n = String(g.pool.length), best = pbs[n]; const ok = g.slots.every((x, i) => x != null && String(x) === String(order[i]?.id)); const nb = ok && (best === undefined || t < best); if (nb) setPbs({ ...pbs, [n]: t }); return { ...g, checked: true, newPb: nb }; }); };
  return (
    <div className="flex flex-col items-center mt-10 lg:mt-0 gap-4 px-2">
      <div className="bg-background-dark clamp-[p-4-8-clamp] rounded-xl shadow-lg w-full max-w-[110rem] flex flex-col items-center lg:h-[calc(100vh-150px)]">
        <h1 className="text-5xl font-bold text-center text-white">LEVEL RANK</h1>
        {cfg.timer && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <div className="flex items-center gap-2 rounded-full bg-black/30 px-4 py-1 text-xl font-semibold tabular-nums text-foreground"><Timer size={20} className="text-secondary-light" /><Duration ms={game.elapsed || 0} /></div>
            <div className={cn("flex items-center gap-2 rounded-full px-4 py-1 text-xl font-semibold tabular-nums", game.newPb ? "bg-primary/20 text-primary" : "bg-black/30 text-secondary-light")}>
              <Trophy size={20} />
              {game.newPb ? "New PB!" : pbs[String(game.pool.length)] !== undefined ? <>PB <Duration ms={pbs[String(game.pool.length)]} /></> : "No PB yet"}
            </div>
          </div>
        )}
        <p className={cn("text-center my-4 text-lg", !game.checked ? "text-secondary-light" : perfect ? "font-bold text-green-400" : score === 0 ? "font-bold text-destructive" : "font-bold text-amber-200")}>
          {game.checked ? (perfect ? "Perfect! You placed all " + order.length + " levels correctly." : "You placed " + score + "/" + order.length + " levels in the correct slot.") : "Drag each level into the slot matching its placement on the list, or select a level and click an empty slot."}
        </p>
        <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:grid-rows-[minmax(0,1fr)] lg:min-h-0 lg:flex-1 gap-4">
          <section className={SEC} onDragOver={(e) => { if (!game.checked) e.preventDefault(); }} onDrop={(e) => { const id = dragged(e); if (id != null && !game.checked) unplace(id); }}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Levels</h2><span className="text-sm text-secondary-light">{left.length} left</span></div>
            <ScrollArea className="grow" viewportClassName="px-0"><div className="flex flex-col gap-2 p-1 pr-4">{left.map((id) => <LevelCard key={String(id)} level={lv(id)!} selected={same(chosen, id)} onClick={() => setPick(id)} {...dragProps(id)} />)}</div></ScrollArea>
          </section>
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Placements</h2><span className="text-sm text-secondary-light">{placed.size} / {order.length}</span></div>
            <ScrollArea className="grow" viewportClassName="px-0"><div className="flex flex-col gap-2 p-1 pr-4">
              {order.map((target, i) => { const id = game.slots[i], l = lv(id); return (
                <PlacementSlot key={String(target.id)} position={target.position!} level={l} selected={!!l && same(chosen, id)} disabled={game.checked}
                  result={game.checked ? (same(id, target.id) ? "correct" : "wrong") : undefined}
                  placeLabel={canPlace && shown ? "Place " + shown.name + " here" : undefined}
                  onPlaceSelected={() => { if (canPlace) put(chosen!, i); }} onSelect={() => { if (l) setPick(id); }} onRemove={() => { if (l) unplace(id!); }}
                  onDrop={(e) => { const d = dragged(e); if (d != null) put(d, i); }} dragProps={l ? dragProps(id!) : {}} />
              ); })}
            </div></ScrollArea>
          </section>
          <section className={SEC}>
            <div className="mb-3 flex items-baseline justify-between gap-2 px-1"><h2 className="text-2xl font-bold text-foreground">Video</h2></div>
            {!shown && <p className="text-center text-secondary-light italic py-6">Click a level to watch its verification.</p>}
            {shown && (
              <div className="flex flex-col gap-4">
                {shown.video_url ? <VideoPlayer videoUrl={shown.video_url} /> : <div className="w-full aspect-video flex items-center justify-center bg-background rounded-2xl"><p className="text-secondary-foreground">No video available.</p></div>}
                <div className="px-1"><h3 className="clamp-[text-base-3xl-clamp] font-semibold text-foreground wrap-break-word">{game.checked ? "#" + shown.position + " - " + shown.name : shown.name}</h3><p className="text-input clamp-[text-xs-lg-clamp]">ID: {shown.level_id ?? "Unknown"}</p></div>
              </div>
            )}
          </section>
        </div>
        <div className="flex justify-center mt-4">
          {game.checked ? <button type="button" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 py-2 px-10 rounded-lg font-semibold" onClick={() => setGame(deal(cfg))}>Play Again</button>
            : <button disabled={left.length > 0} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 py-2 px-10 rounded-lg font-semibold" onClick={submit}>Submit</button>}
        </div>
      </div>
      <div className="flex flex-col items-center">
        <div className="flex justify-center"><SaveButtons name="level-rank" value={{ currentGameState: game, personalBests: pbs, settings: cfg }} confirmReset onImport={load} onReset={() => setGame(deal(cfg))} /></div>
        <div className="flex justify-center mt-5"><button type="button" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg text-white h-10 bg-background-darker py-1 px-10 rounded-xl hover:bg-background-darker hover:brightness-110" onClick={() => setAskReturn(true)}>Return to Menu</button></div>
      </div>
      {askReturn && <Confirm title="Return to Menu" text="Returning to the menu will erase your current round progress. Are you sure?" onConfirm={() => { setGame(null); toast("Progress reset.", "warn"); }} onClose={() => setAskReturn(false)} />}
    </div>
  );
}
