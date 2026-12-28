import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { LevelHistory, LevelInfo, MENU_BTN, RANGE_BOX, SaveButtons, Switch, gamePool, inRange, outOfRange, rangeBox, savedNumber, shuffle, useSaved } from "../components/games";
import { NumberField, NumberInput, SubscribeButton } from "../components/ui/form";
import { Confirm } from "../components/SettingsDialog";
import { toast } from "../components/Toaster";
import { meta } from "../lib/meta";

// AREDL's Extreme Demon Roulette: get at least 1% on a random level, then 1% more than last time on the next one, until 100%.
export const Route = createFileRoute("/games/roulette")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: meta({ title: "Timmy Roulette" }) }),
  component: Roulette,
});

type Settings = { start: number | string | null; end: number | string | null; duo: boolean; legacy: boolean };
const schema = z.object({ rangeStart: rangeBox("Range start"), rangeEnd: rangeBox("Range end"), includeTwoPlayer: z.boolean(), includeLegacy: z.boolean() });
type Game = { order: (string | number)[]; history: { id: string | number; percent: number }[]; need: number; done: boolean; gaveUp: boolean; pct?: string } | null;

function Roulette() {
  const levels = Route.useLoaderData();
  // AREDL keeps the settings of the last game you started
  const [cfg, setCfg] = useSaved<Settings>("roulette-settings", { start: null, end: null, duo: false, legacy: false });
  const [game, setGame] = useSaved<Game>("roulette", null);
  const pct = game?.pct ?? "", setPct = (v: string) => setGame((g) => (g ? { ...g, pct: v } : g)); // what you typed is kept with the round
  const [askReturn, setAskReturn] = useState(false);
  const every = gamePool(levels, { duo: true, legacy: true });
  const lv = (id: string | number) => every.find((l) => String(l.id) === String(id)) ?? levels.find((l) => String(l.id) === String(id));

  const deal = (pool: Level[]): Game => ({ order: shuffle(pool).map((l) => l.id), history: [], need: 1, done: false, gaveUp: false });
  const toMenu = () => { setGame(null); toast("Progress reset.", "warn"); };
  const poolOf = (c: Settings) => inRange(gamePool(levels, c), savedNumber(c.start), savedNumber(c.end));
  const form = useForm({
    defaultValues: { rangeStart: savedNumber(cfg.start), rangeEnd: savedNumber(cfg.end), includeTwoPlayer: cfg.duo, includeLegacy: cfg.legacy },
    validators: { onChange: schema, onSubmit: schema },
    onSubmit: ({ value: v, formApi }) => {
      const bad = outOfRange(v.rangeStart, v.rangeEnd, every.length);
      if (bad) { formApi.setErrorMap({ onSubmit: { fields: bad } } as never); return; }
      const c: Settings = { start: v.rangeStart, end: v.rangeEnd, duo: v.includeTwoPlayer, legacy: v.includeLegacy };
      // a range typed the wrong way round is turned around
      if (v.rangeStart != null && v.rangeEnd != null && v.rangeEnd < v.rangeStart) { c.start = v.rangeEnd; c.end = v.rangeStart; }
      const pool = poolOf(c);
      if (!pool.length) { toast("There are no levels available to pick from.", "warn"); return; }
      setCfg(c); setGame(deal(pool));
    },
  });
  if (!game) {
    return (
      <div className="mt-8 lg:mt-10 flex items-start justify-center">
        <form id="start-roulette" className="bg-background-dark clamp-[py-6-24-clamp] clamp-[px-6-28-clamp] rounded-xl shadow-lg w-full max-w-7xl lg:h-160 backdrop-blur-md" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
          <h1 className="text-center mb-6 text-secondary-foreground font-bold" style={{ fontSize: "3rem" }}>ROULETTE</h1>
          <p className="text-center mb-8 text-secondary-light text-lg">Select the level range to continue: (Leave empty for all levels)</p>
          <div className="flex gap-6 mb-6 justify-center">
            <form.Field name="rangeStart">{(f) => <NumberField f={f} label="Range Start" placeholder="Range Start" className={RANGE_BOX} wrapper="w-full max-w-xs" />}</form.Field>
            <form.Field name="rangeEnd">{(f) => <NumberField f={f} label="Range End" placeholder="Range End" className={RANGE_BOX} wrapper="w-full max-w-xs" />}</form.Field>
          </div>
          <div className="flex justify-center gap-8 mb-6">
            <form.Field name="includeTwoPlayer">{(f) => <Switch label="Include 2P (Duo) Levels" checked={f.state.value} onChange={f.handleChange} />}</form.Field>
            <form.Field name="includeLegacy">{(f) => <Switch label="Include Legacy Levels" checked={f.state.value} onChange={f.handleChange} />}</form.Field>
          </div>
          <div className="flex flex-col items-center gap-6">
            <SubscribeButton form={form} label="START" className="max-w-60 py-9 font-semibold rounded-xl w-full mt-8" />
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
  const historyBox = <LevelHistory entries={game.history.flatMap((h) => { const l = lv(h.id); return l ? [{ level: l, percent: h.percent }] : []; })} />;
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
            <LevelInfo level={cur!} />
          </div>
          <div className="flex flex-col items-center justify-center lg:ml-auto lg:mr-6 space-y-4">
            <NumberInput className="w-48 px-4 py-3 rounded-xl bg-black/20 text-foreground placeholder-muted-foreground focus:ring-2 focus:ring-primary outline-none text-center text-base" placeholder={"AT LEAST " + game.need + "%"} min={0} max={100} value={pct === "" ? null : Number(pct)} onChange={(v) => setPct(v == null ? "" : String(v))} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
            <button type="button" onClick={submit} className={BTN + " transition-all hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-12 py-6 rounded-md text-lg font-semibold"}>Done</button>
          </div>
        </div>
        <div className="flex flex-col w-full"><div className="space-y-4" /></div>
        <div className="flex justify-center mt-auto"><SaveButtons name="roulette" value={game} confirmReset onImport={(v) => setGame(v)} onReset={() => { const pool = poolOf(cfg); setGame(pool.length ? deal(pool) : null); }} /></div>
        <div className="flex justify-center mt-5"><button type="button" className={MENU_BTN} onClick={() => setAskReturn(true)}>Return to Menu</button></div>
      </div>
      {historyBox}
      {confirmReturn}
    </div>
  );
}
