import { TagsSelector } from "../components/TagsSelector";
import { tagsFor, type Tag } from "../lib/tags";
import { ScrollView } from "../components/ui/scroll";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, Box, CloseButton, Dialog, Radios, SortArrow } from "../components/SettingsDialog";
import { NLW_TIERS } from "../lib/nlw";
import confetti from "canvas-confetti";
import { useEffect, useMemo, useRef, useState } from "react";
import { text, useSetUrl, useUrl } from "../lib/url";
import { createFileRoute } from "@tanstack/react-router";
import { Funnel, MousePointer2 } from "lucide-react";
import { Pager } from "../components/Picker";
import { PAGER_SIZE } from "../lib/ui";
import clsx from "clsx";
import { get, levelPrefix, type Level } from "../lib/api";
import { SearchBar } from "../components/aredl";
import { shuffle, useSaved } from "../components/games";
import { toast } from "../components/Toaster";

// AREDL's Wheel Spinner: pick levels, spin the wheel, and let fate decide.
export const Route = createFileRoute("/games/wheel-spinner")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Wheel Spinner" }, { name: "description", content: "Select levels, spin the wheel, and let fate decide." }] }),
  component: Wheel,
});

// AREDL's wheel: dark grey sectors with each level's thumbnail clipped in, a dark tint, and the name along the radius
const R = 250;
type Picked = { level: string; weight: number };
const NONE: Picked[] = [];
// the picked levels are in the address, like AREDL, so a wheel can be shared as a link; a level counts once
const picked = (v: unknown): Picked[] | undefined => (Array.isArray(v) ? (v as Partial<Picked>[]).filter((x, i, a) => x && x.level != null && a.findIndex((y) => String(y?.level) === String(x.level)) === i).map((x) => ({ level: String(x.level), weight: Number(x.weight) >= 1 ? Number(x.weight) : 1 })) : undefined);
type Sector = { l: Level; start: number; end: number; mid: number };
const norm = (a: number) => ((a % 360) + 360) % 360;
const pt = (a: number, rad = R) => [R + rad * Math.sin((a * Math.PI) / 180), R - rad * Math.cos((a * Math.PI) / 180)];
const wOf = (w: number) => (Number.isFinite(w) && w > 0 ? w : 1);
// a level's slice is as wide as its share of all the weights
function sectorsOf(items: { l: Level; weight: number }[]): Sector[] {
  const total = items.reduce((t, x) => t + wOf(x.weight), 0); let a = 0;
  return items.map((x) => { const start = a, end = (a += (wOf(x.weight) / total) * 360); return { l: x.l, start, end, mid: (start + end) / 2 }; });
}
function sectorPath(s: Sector) {
  if (s.end - s.start >= 359.999) return `M ${R} 0 A ${R} ${R} 0 1 1 ${R} ${2 * R} A ${R} ${R} 0 1 1 ${R} 0 Z`;
  const [x1, y1] = pt(s.start), [x2, y2] = pt(s.end);
  return `M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 ${s.end - s.start > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
}
const fontSize = (s: Sector) => Math.max(9, Math.min(18, (R * 0.62) / (Math.max(s.l.name.length, 1) * 0.58), (((s.end - s.start) * Math.PI * (R - 22)) / 180) * 0.65));
const SPIN_MS = 10000, TURNS = 6;
const ease = (p: number) => 1 - Math.pow(1 - p, 2) * Math.exp(-0.8 * p);

// AREDL's NumberInput with two decimals: shows 1.00 and keeps what you type while the field is focused
function WeightInput({ value, onChange, disabled, label }: { value: number; onChange: (n: number) => void; disabled: boolean; label: string }) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <input type="text" inputMode="decimal" aria-label={label} disabled={disabled} value={typing ?? value.toFixed(2)}
      className="rounded-md bg-background-light ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 h-8 w-16 p-2 text-sm text-center"
      onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onFocus={() => setTyping(value.toFixed(2))} onBlur={() => setTyping(null)}
      onChange={(e) => { setTyping(e.target.value); const n = Number(e.target.value); if (e.target.value === "") onChange(1); else if (!isNaN(n)) onChange(n); }} />
  );
}
const PER = 20;

type WF = { sort: "rank" | "enjoyment"; reverse: boolean; tiers: string[]; ranges: Record<"rank" | "edel_enjoyment" | "gddl_tier", { min?: number; max?: number }>; tags: Record<string, boolean> };
const WF_DEFAULT: WF = { sort: "rank", reverse: false, tiers: [], ranges: { rank: {}, edel_enjoyment: {}, gddl_tier: {} }, tags: {} };
const RANGE_LABEL: Record<string, string> = { rank: "Position", edel_enjoyment: "EDEL Enjoyment", gddl_tier: "GDDL Tier" };
const RANGE_INPUT = "clamp-[text-sm-lg-clamp] w-12 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
// AREDL's "Wheel Spinner Search Settings" window
function WheelSettings({ value, tags, onApply, onClose }: { value: WF; tags: Tag[]; onApply: (f: WF) => void; onClose: () => void }) {
  const [f, setF] = useState<WF>(value);
  const H = "clamp-[text-lg-xl-clamp] font-semibold mb-2";
  return (
    <Dialog title="Wheel Spinner Search Settings" sub="Sort and filter options for levels to select from for the wheel spinner." onClose={onClose}
      footer={<>
        <button type="button" className={BTN_PRIMARY} onClick={() => { onApply(f); onClose(); }}>Apply</button>
        <button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button>
        <button type="button" className={BTN_DESTRUCTIVE} onClick={() => { onApply(WF_DEFAULT); onClose(); }}>Reset all</button>
      </>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 id="sort-label" className={H}>Sort Type <SortArrow desc={f.reverse} onClick={() => setF({ ...f, reverse: !f.reverse })} /></h3>
          <div className="bg-background-dark lg:h-[30vh] p-4 rounded-xl">
            <Radios className="flex flex-col gap-2" value={f.sort} onChange={(k) => setF({ ...f, sort: k as WF["sort"] })} options={[["rank", "Timmylist Rank"], ["enjoyment", "EDEL Enjoyment"]]} />
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H + " "}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[30vh]">
            <ScrollView root="relative flex flex-col overflow-hidden h-full" className="min-h-0 flex-1 px-3 w-full">
              <div className="mb-4 p-2">
                <h3 className="clamp-[text-sm-lg-clamp] font-semibold mb-2">NLW Tiers:</h3>
                <div className="flex flex-wrap gap-2">
                  {NLW_TIERS.map((t) => { const on = f.tiers.includes(t), flip = () => setF({ ...f, tiers: on ? f.tiers.filter((x) => x !== t) : [...f.tiers, t] }); return (
                    <div key={t} className="flex items-center space-x-2"><Box id={t} on={on} onClick={flip} /><label className="clamp-[text-sm-lg-clamp]" htmlFor={t}>{t}</label></div>
                  ); })}
                </div>
              </div>
              {(Object.keys(f.ranges) as (keyof WF["ranges"])[]).map((k) => { const r = f.ranges[k], put = (side: "min" | "max", v: string) => setF({ ...f, ranges: { ...f.ranges, [k]: { ...r, [side]: v ? Number(v) : undefined } } }); return (
                <div key={k} className="clamp-[mb-1-4-clamp] p-2 rounded-xl">
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold capitalize">{RANGE_LABEL[k]}:</h3>
                  <div className="flex items-center space-x-2">
                    <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">From</span>
                    <input type="text" aria-label={RANGE_LABEL[k] + " minimum"} value={r.min || ""} onChange={(e) => put("min", e.target.value)} className={RANGE_INPUT} />
                    <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">to</span>
                    <input type="text" aria-label={RANGE_LABEL[k] + " maximum"} value={r.max || ""} onChange={(e) => put("max", e.target.value)} className={RANGE_INPUT} />
                  </div>
                </div>
              ); })}
            </ScrollView>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Tags</h3>
          <TagsSelector tags={tags} states={f.tags} onChange={(t) => setF({ ...f, tags: t })} />
        </div>
      </div>
    </Dialog>
  );
}

function Wheel() {
  const all = Route.useLoaderData();
  const [sel, setSel] = useUrl<Picked[]>("selected_levels", NONE, picked);
  const [history, setHistory] = useSaved<(string | number)[]>("wheel-history", []);
  const [q, setQ] = useUrl("search", "", text());
  const [page, setPage] = useState(1);
  const [wf, setWf] = useUrl<WF>("filters", WF_DEFAULT, (v) => (v && typeof v === "object" ? { ...WF_DEFAULT, ...(v as WF), ranges: { ...WF_DEFAULT.ranges, ...(v as WF).ranges } } : undefined));
  // AREDL keeps the wheel in the browser too: without anything in the address, the last one comes back
  const setUrl = useSetUrl(), [kept, setKept] = useSaved<Record<string, unknown> | null>("wheel-settings", null), opened = useRef(false);
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      let last = kept;
      if (!last) { try { last = { selected_levels: picked(JSON.parse(localStorage.getItem("tml-wheel-levels") || "[]")) }; } catch { /* nothing saved */ } }
      if (last && !sel.length && !q && wf === WF_DEFAULT && Object.values(last).some((x) => x && Object.keys(x).length)) { setUrl(last); return; }
    }
    setKept({ selected_levels: sel, search: q, filters: wf === WF_DEFAULT || JSON.stringify(wf) === JSON.stringify(WF_DEFAULT) ? undefined : wf });
  }, [sel, q, wf]); // eslint-disable-line react-hooks/exhaustive-deps
  const [filter, setFilter] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [round, setRound] = useState(false); // from the spin until the result window closes; the list is locked meanwhile
  const [winner, setWinner] = useState<Level | null>(null);
  const wheel = useRef<HTMLDivElement>(null), turned = useRef(0), raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const inR = (v: number | null | undefined, r: { min?: number; max?: number }) => (r.min == null || (v != null && v >= r.min)) && (r.max == null || (v != null && v <= r.max));
  const list = useMemo(() => {
    const out = all.filter((l) => !l.platformer && (!q.trim() || l.name.toLowerCase().includes(q.trim().toLowerCase()))
      && (!wf.tiers.length || (l.nlw_tier != null && wf.tiers.includes(l.nlw_tier)))
      && inR(l.position, wf.ranges.rank) && inR(l.edel_enjoyment, wf.ranges.edel_enjoyment) && inR(l.gddl_tier, wf.ranges.gddl_tier)
      && Object.entries(wf.tags).every(([t, want]) => (l.tags ?? []).includes(t) === want));
    // placed levels first, then legacy, then pending ones
    const key = (l: Level) => (wf.sort === "enjoyment" ? -(l.edel_enjoyment ?? -1) : l.position ?? (l.legacy ? 1e6 : 1e7));
    out.sort((a, b) => key(a) - key(b));
    return wf.reverse ? out.reverse() : out;
  }, [all, q, wf]);
  const pages = Math.max(1, Math.ceil(list.length / PER)), shown = list.slice((page - 1) * PER, page * PER);
  const items = sel.map((x) => ({ l: all.find((l) => String(l.id) === x.level), weight: x.weight })).filter((x): x is { l: Level; weight: number } => !!x.l);
  const sectors = sectorsOf(items), n = sectors.length;
  const weightOf = (id: string) => sel.find((x) => x.level === id)?.weight;
  const toggle = (id: string) => setSel((s) => (s.some((x) => x.level === id) ? s.filter((x) => x.level !== id) : shuffle([...s, { level: id, weight: 1 }])));
  const spin = () => {
    if (!n || round) return;
    // a heavier level is that much more likely
    let ticket = Math.random() * items.reduce((t, x) => t + wOf(x.weight), 0), i = n - 1;
    for (let k = 0; k < n; k++) { ticket -= wOf(items[k].weight); if (ticket < 0) { i = k; break; } }
    const s = sectors[i], from = turned.current, target = s.start + Math.random() * (s.end - s.start);
    // the pointer sits on the right of the wheel, 90 degrees clockwise from the top
    const to = from + norm(90 - (from + target)) + TURNS * 360, t0 = performance.now();
    setRound(true); setSpinning(true); setWinner(null);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / SPIN_MS); turned.current = from + (to - from) * ease(p);
      if (wheel.current) wheel.current.style.transform = "rotate(" + turned.current + "deg)";
      if (p < 1) { raf.current = requestAnimationFrame(step); return; }
      setSpinning(false); setWinner(s.l); setHistory((h) => [s.l.id, ...h].slice(0, 50));
      try { confetti(); } catch { /* no canvas */ }
    };
    raf.current = requestAnimationFrame(step);
  };
  const closeResult = () => { setWinner(null); setRound(false); };
  return (
    <div className="mt-8 lg:mt-10 flex flex-col items-center justify-center gap-4">
      <div className="bg-background-dark py-8 px-8 rounded-xl shadow-lg w-full max-w-360 backdrop-blur-md text-center">
        <h1 className="text-5xl font-bold text-secondary-foreground mb-6">WHEEL SPINNER</h1>
        <p className="text-lg text-secondary-light mb-6">Select levels, spin the wheel, and let fate decide.</p>
        <div className="flex flex-col lg:flex-row justify-center gap-10 w-full">
          <div className="flex flex-col items-center gap-4 w-full lg:w-1/2">
            {n ? (
              <div className="relative inline-block rounded-full aspect-square w-[min(80vw,31.25rem)] max-w-full" style={{ pointerEvents: round ? "none" : undefined, boxShadow: "rgba(0, 0, 0, 0.6) 0px 0px 20px" }}>
                <div className="relative overflow-hidden rounded-full w-full h-full">
                  <div ref={wheel} className="h-full w-full" style={{ willChange: spinning ? "transform" : "auto", transform: "rotate(" + turned.current + "deg)" }}>
                    <svg viewBox="0 0 500 500" className="block h-full w-full rounded-full" role="img" aria-label={"Wheel with " + n + " items"}>
                      <defs>{sectors.map((x, i) => <clipPath key={String(x.l.id)} id={"wheel-sector-" + i}><path d={sectorPath(x)} /></clipPath>)}</defs>
                      {sectors.map((x, i) => {
                        const d = sectorPath(x), [tx, ty] = pt(x.mid, R - 22), pic = n <= 30 ? x.l.thumbnail : null; // AREDL leaves the pictures out above 30 levels
                        return (
                          <g key={String(x.l.id)}>
                            <path d={d} fill={i % 2 ? "#1f1f1f" : "#3b3b3b"} />
                            {pic && <image href={pic} x="0" y="0" width="500" height="500" preserveAspectRatio="xMidYMid slice" clipPath={"url(#wheel-sector-" + i + ")"} opacity="0.9" />}
                            {pic && <path d={d} fill="rgba(0,0,0,0.35)" />}
                            <text x={tx} y={ty} fill="#ffffff" fontFamily="Poppins" fontSize={fontSize(x)} fontWeight="700" paintOrder="stroke" stroke="rgba(0,0,0,0.6)" strokeWidth="3" strokeLinejoin="round" textAnchor="end" dominantBaseline="middle" transform={`rotate(${x.mid - 90}, ${tx}, ${ty})`}>{x.l.name}</text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
                <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ transform: "translate(-50%, -50%) rotate(90deg) translateY(calc(-0.63 * min(80vw, 31.25rem)))" }}>
                  <div className="absolute left-1/2 top-full -translate-x-1/2" style={{ width: 100, height: 100 }}>
                    <div className="relative w-full h-full">
                      <MousePointer2 className="absolute inset-0 w-full h-full rotate-225 text-black opacity-60 blur-sm scale-110" strokeWidth={3} />
                      <MousePointer2 className="absolute inset-0 w-full h-full rotate-225 text-primary" fill="currentColor" strokeWidth={2} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-secondary-light italic mt-4">Please select at least one level to spin.</p>
            )}
            {!round ? (
              <button type="button" onClick={spin} disabled={!n} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 mt-4 px-6 py-3 rounded-lg font-semibold transition-opacity">Spin the Wheel</button>
            ) : <div className="mt-4 h-10 text-sm text-secondary-light">{spinning ? "Spinning..." : ""}</div>}
            {winner && (
              <Dialog title="Winner" onClose={closeResult} width="w-lg" titleClass="mb-1 text-secondary-foreground font-semibold tracking-tight text-2xl text-shadow-3" footerClass="flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end" style={winner.thumbnail ? { backgroundImage: "url(" + JSON.stringify(winner.thumbnail) + ")", backgroundSize: "cover", backgroundPosition: "center center" } : undefined}
                footer={<><CloseButton className={BTN_SECONDARY}>Close</CloseButton><CloseButton className={BTN_PRIMARY} onClick={() => setSel((s) => s.filter((x) => x.level !== String(winner.id)))}>Remove</CloseButton></>}>
                <h2 className="text-3xl my-4 font-semibold text-white text-shadow-3">{levelPrefix(winner)}{winner.name}</h2>
              </Dialog>
            )}
          </div>
          <div className="w-full lg:w-[40%] max-h-150 flex flex-col gap-4">
            <div className="bg-background-light p-4 rounded-md h-full border border-border flex flex-col">
              <div className={clsx("px-1 flex flex-col items-center justify-between gap-3 mb-4", round && "pointer-events-none opacity-50")}>
                <div className="flex items-center gap-3">
                  <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />
                  <button type="button" className="contents" aria-label="Filters" onClick={() => setFilter(true)}><Funnel className={"w-8 h-8 text-secondary-light hover:text-secondary-foreground cursor-pointer transition-colors"} /></button>
                  {filter && <WheelSettings value={wf} tags={tagsFor(false)} onApply={(f) => { setWf(f); setPage(1); }} onClose={() => setFilter(false)} />}
                </div>
                <div className="flex w-full items-center justify-end gap-3">
                  <button type="button" className={clsx("inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent", PAGER_SIZE, "text-xs px-4 py-2")} onClick={() => setSel((s) => shuffle([...s, ...shown.filter((l) => !s.some((x) => x.level === String(l.id))).map((l) => ({ level: String(l.id), weight: 1 }))]))}>Select All</button>
                  <button type="button" className={clsx("inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-destructive text-destructive-foreground", PAGER_SIZE, "text-xs px-4 py-2")} onClick={() => { setSel([], { search: undefined, filters: undefined }); setPage(1); }}>Clear All</button>
                </div>
              </div>
              <ScrollView root="relative flex min-h-0 flex-col overflow-hidden mb-2 h-[425px]" className="min-h-0 flex-1 px-3 w-full">
                <div className="flex flex-col gap-1 pr-2">
                  {shown.map((l) => { const id = String(l.id), w = weightOf(id), on = w != null; return (
                    <div key={id} role="button" tabIndex={0} onClick={() => { if (!round) toggle(id); }} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !round) { e.preventDefault(); toggle(id); } }} className={clsx("flex items-center justify-between px-3 py-1.5 rounded-md transition-colors", round ? "opacity-50 cursor-not-allowed" : "hover:bg-muted cursor-pointer")}>
                      <span className={clsx("min-w-0 flex-1 truncate text-left text-sm text-secondary-foreground", l.legacy && "opacity-50")}>{levelPrefix(l)}{l.name}</span>
                      {on && (
                        <div className="ml-2 flex items-center gap-1 text-xs text-secondary-light">
                          <p>Weight</p>
                          <WeightInput value={w} disabled={round} label={"Weight for " + l.name} onChange={(v) => setSel((s) => s.map((x) => (x.level === id ? { ...x, weight: v } : x)))} />
                        </div>
                      )}
                      <Box on={on} onClick={() => {}} className="pointer-events-none" />
                    </div>
                  ); })}
                </div>
              </ScrollView>
              <div className={round ? "pointer-events-none opacity-50" : ""}><Pager page={page} pages={pages} setPage={setPage} /></div>
            </div>
          </div>
        </div>
      </div>
      <div className="w-full lg:w-1/2 clamp-[p-2-4-clamp] bg-background-dark rounded-xl shadow-md mx-auto">
        <h2 className="clamp-[text-2xl-3xl-clamp] font-bold text-center  text-foreground">Spin History</h2>
        {history.length ? (
          <div className="space-y-2">
            {history.map((id, i) => { const l = all.find((x) => String(x.id) === String(id)); if (!l) return null; return (
              <div key={i} className="relative rounded-xl overflow-hidden clamp-[p-2-6-clamp] bg-black/20">
                {l.thumbnail && <img className="absolute inset-0 w-full h-full object-cover" src={l.thumbnail} alt="" />}
                <div className="relative z-10 flex justify-between items-center h-full px-4"><h3 className="clamp-[text-sm-xl-clamp] font-bold text-shadow-3">{l.position ? "#" + l.position + " - " : l.legacy ? "Legacy - " : "Pending - "}{l.name}</h3></div>
              </div>
            ); })}
          </div>
        ) : <p className="text-center text-secondary-light italic text-lg">No spins yet.</p>}
      </div>
      {/* AREDL: a full-width button under the history; clearing it says "Spin history reset." */}
      {history.length > 0 && <button type="button" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 w-full max-w-180" onClick={() => { setHistory([]); toast("Spin history reset.", "warn"); }}>Clear Spin History</button>}
    </div>
  );
}
