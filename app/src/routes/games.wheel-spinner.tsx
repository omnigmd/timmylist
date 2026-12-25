import { ScrollView } from "../components/ui/scroll";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, Box, CloseButton, Dialog, Radios, SortArrow } from "../components/SettingsDialog";
import { NLW_TIERS } from "../lib/nlw";
import confetti from "canvas-confetti";
import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Funnel, MousePointer2 } from "lucide-react";
import { Check } from "lucide-react";
import { PAGER_BASE, PAGER_ON, PAGER_OUTLINE, PAGER_SIZE } from "../lib/ui";
import clsx from "clsx";
import { get, type Level } from "../lib/api";
import { SearchBar } from "../components/aredl";
import { useSaved } from "../components/games";
import { toast } from "../components/Toaster";

// AREDL's Wheel Spinner: pick levels, spin the wheel, and let fate decide.
export const Route = createFileRoute("/games/wheel-spinner")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Wheel Spinner" }] }),
  component: Wheel,
});

// AREDL's wheel: dark grey sectors with each level's thumbnail clipped in, a dark tint, and the name along the radius
const R = 250;
let measureCtx: CanvasRenderingContext2D | null = null;
const fontSize = (name: string) => {
  try { measureCtx ??= document.createElement("canvas").getContext("2d"); if (!measureCtx) return 18; measureCtx.font = "700 18px Poppins"; const w = measureCtx.measureText(name).width; return w > R * 0.55 ? (18 * R * 0.55) / w : 18; } catch { return 18; }
};
const PER = 20;

type WF = { sort: "rank" | "enjoyment"; reverse: boolean; tiers: string[]; ranges: Record<"rank" | "edel_enjoyment" | "gddl_tier", { min?: number; max?: number }>; tags: Record<string, boolean> };
const WF_DEFAULT: WF = { sort: "rank", reverse: false, tiers: [], ranges: { rank: {}, edel_enjoyment: {}, gddl_tier: {} }, tags: {} };
const RANGE_LABEL: Record<string, string> = { rank: "Position", edel_enjoyment: "EDEL Enjoyment", gddl_tier: "GDDL Tier" };
const RANGE_INPUT = "clamp-[text-sm-lg-clamp] w-12 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
// AREDL's "Wheel Spinner Search Settings" window
function WheelSettings({ value, tags, onApply, onClose }: { value: WF; tags: string[]; onApply: (f: WF) => void; onClose: () => void }) {
  const [f, setF] = useState<WF>(value);
  const H = "clamp-[text-lg-xl-clamp] font-semibold mb-2";
  const cycle = (t: string) => { const n = { ...f.tags }; if (!(t in n)) n[t] = true; else if (n[t]) n[t] = false; else delete n[t]; setF({ ...f, tags: n }); };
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
          <div className="bg-background-dark lg:h-[30vh] rounded-lg p-4 w-full">
            <ScrollView root="relative flex flex-col overflow-hidden h-full" className="min-h-0 flex-1 px-3 w-full">
              <div className="flex flex-wrap gap-2">
                {tags.length ? tags.map((t) => (
                  <button key={t} type="button" onClick={() => cycle(t)} className={clsx("px-2 py-1 clamp-[text-xs-sm-clamp] font-medium rounded cursor-pointer transition-colors", !(t in f.tags) ? "bg-background-light text-secondary-foreground" : f.tags[t] ? "bg-confirm-transparent text-confirm-light" : "bg-destructive-transparent text-destructive-light")}>{t}</button>
                )) : <p className="text-secondary-light">No tags available.</p>}
              </div>
            </ScrollView>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function Wheel() {
  const all = Route.useLoaderData();
  const [sel, setSel] = useSaved<string[]>("wheel-selected", []);
  const [history, setHistory] = useSaved<(string | number)[]>("wheel-history", []);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [wf, setWf] = useState<WF>(WF_DEFAULT);
  const [filter, setFilter] = useState(false);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Level | null>(null);
  const spins = useRef(0);
  const inR = (v: number | null | undefined, r: { min?: number; max?: number }) => (r.min == null || (v != null && v >= r.min)) && (r.max == null || (v != null && v <= r.max));
  const list = useMemo(() => {
    const out = all.filter((l) => !l.pending && (!q.trim() || l.name.toLowerCase().includes(q.trim().toLowerCase()))
      && (!wf.tiers.length || (l.nlw_tier != null && wf.tiers.includes(l.nlw_tier)))
      && inR(l.position, wf.ranges.rank) && inR(l.edel_enjoyment, wf.ranges.edel_enjoyment) && inR(l.gddl_tier, wf.ranges.gddl_tier)
      && Object.entries(wf.tags).every(([t, want]) => (l.tags ?? []).includes(t) === want));
    const key = (l: Level) => (wf.sort === "enjoyment" ? -(l.edel_enjoyment ?? -Infinity) : l.position ?? Infinity);
    out.sort((a, b) => key(a) - key(b));
    return wf.reverse ? out.reverse() : out;
  }, [all, q, wf]);
  const filtered = JSON.stringify(wf) !== JSON.stringify(WF_DEFAULT);
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const chosen = all.filter((l) => sel.includes(String(l.id)));
  const n = chosen.length, seg = n ? 360 / n : 360;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const spin = () => {
    if (!n || spinning) return;
    const i = Math.floor(Math.random() * n);
    spins.current += 5 + Math.floor(Math.random() * 3);
    // AREDL's pointer sits on the right of the wheel (90deg clockwise from the top); land sector i's middle (with a little jitter) under it
    const jitter = (Math.random() - 0.5) * seg * 0.7;
    const target = spins.current * 360 + ((((90 - (i * seg + seg / 2 + jitter)) % 360) + 360) % 360);
    setSpinning(true); setWinner(null); setAngle(target);
    setTimeout(() => { setSpinning(false); setWinner(chosen[i]); setHistory((h) => [chosen[i].id, ...h].slice(0, 50)); try { confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 } }); } catch { /* no canvas */ } }, 5200);
  };
  const pt = (a: number, rad = R) => [R + rad * Math.sin((a * Math.PI) / 180), R - rad * Math.cos((a * Math.PI) / 180)];
  return (
    <div className="mt-8 lg:mt-10 flex flex-col items-center justify-center gap-4">
      <div className="bg-background-dark py-8 px-8 rounded-xl shadow-lg w-full max-w-360 backdrop-blur-md text-center">
        <h1 className="text-5xl font-bold text-secondary-foreground mb-6">WHEEL SPINNER</h1>
        <p className="text-lg text-secondary-light mb-6">Select levels, spin the wheel, and let fate decide.</p>
        <div className="flex flex-col lg:flex-row justify-center gap-10 w-full">
          <div className="flex flex-col items-center gap-4 w-full lg:w-1/2">
            {n ? (
              <div className="relative inline-block rounded-full aspect-square w-[min(80vw,31.25rem)] max-w-full" style={{ boxShadow: "rgba(0, 0, 0, 0.6) 0px 0px 20px" }}>
                <div className="relative overflow-hidden rounded-full w-full h-full">
                  <div className="h-full w-full" style={{ willChange: spinning ? "transform" : "auto", transform: "rotate(" + angle + "deg)", transition: spinning ? "transform 5s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : undefined }}>
                    <svg viewBox="0 0 500 500" className="block h-full w-full rounded-full" role="img" aria-label={"Wheel with " + n + " items"}>
                      <defs>{chosen.map((l, i) => { const [x1, y1] = pt(i * seg), [x2, y2] = pt((i + 1) * seg); return <clipPath key={String(l.id)} id={"wheel-sector-" + i}>{n === 1 ? <circle cx={R} cy={R} r={R} /> : <path d={`M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2} Z`} />}</clipPath>; })}</defs>
                      {chosen.map((l, i) => {
                        const [x1, y1] = pt(i * seg), [x2, y2] = pt((i + 1) * seg);
                        const d = n === 1 ? `M ${R} 0 A ${R} ${R} 0 1 1 ${R - 0.01} 0 Z` : `M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
                        const mid = i * seg + seg / 2; const [tx, ty] = pt(mid, R - 22);
                        return (
                          <g key={String(l.id)}>
                            <path d={d} fill={i % 2 ? "#1f1f1f" : "#3b3b3b"} />
                            {l.thumbnail && <image href={l.thumbnail} x="0" y="0" width="500" height="500" preserveAspectRatio="xMidYMid slice" clipPath={"url(#wheel-sector-" + i + ")"} opacity="0.9" />}
                            <path d={d} fill="rgba(0,0,0,0.35)" />
                            <text x={tx} y={ty} fill="#ffffff" fontFamily="Poppins" fontSize={fontSize(l.name)} fontWeight="700" paintOrder="stroke" stroke="rgba(0,0,0,0.6)" strokeWidth="3" strokeLinejoin="round" textAnchor="end" dominantBaseline="middle" transform={`rotate(${mid - 90}, ${tx}, ${ty})`}>{l.name}</text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
                <div className="pointer-events-none absolute left-1/2 top-1/2" style={{ transform: "translate(-50%, -50%) rotate(90deg) translateY(calc(-0.63 * min(80vw, 31.25rem)))" }}>
                  <div className="absolute left-1/2 top-full -translate-x-1/2" style={{ width: 100, height: 100 }}>
                    <div className="relative w-full h-full">
                      <MousePointer2 className="absolute inset-0 w-full h-full rotate-225 text-black opacity-60 blur-sm scale-110" />
                      <MousePointer2 className="absolute inset-0 w-full h-full rotate-225 text-primary" />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-secondary-light italic mt-4">Please select at least one level to spin.</p>
            )}
            <button type="button" onClick={spin} disabled={!n || spinning} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 mt-4 px-6 py-3 rounded-lg font-semibold transition-opacity">Spin the Wheel</button>
            {winner && (
              <Dialog title="Winner" onClose={() => setWinner(null)} width="w-lg" titleClass="mb-1 text-secondary-foreground font-semibold tracking-tight text-2xl text-shadow-3" footerClass="flex flex-col-reverse py-2 gap-2 lg:flex-row lg:justify-end" style={winner.thumbnail ? { backgroundImage: "url(" + JSON.stringify(winner.thumbnail) + ")", backgroundSize: "cover", backgroundPosition: "center center" } : undefined}
                footer={<><CloseButton className={BTN_SECONDARY}>Close</CloseButton><CloseButton className={BTN_PRIMARY} onClick={() => setSel((s) => s.filter((x) => x !== String(winner.id)))}>Remove</CloseButton></>}>
                <h2 className="text-3xl my-4 font-semibold text-white text-shadow-3">{winner.position ? "#" + winner.position + " " : ""}{winner.name}</h2>
              </Dialog>
            )}
          </div>
          <div className="w-full lg:w-[40%] max-h-150 flex flex-col gap-4">
            <div className="bg-background-light p-4 rounded-md h-full border border-border flex flex-col">
              <div className="px-1 flex flex-col items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 w-full relative">
                  <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />
                  <button type="button" aria-label="Filters" onClick={() => setFilter(true)}><Funnel className={clsx("w-8 h-8 hover:text-secondary-foreground cursor-pointer transition-colors", filtered ? "text-primary" : "text-secondary-light")} /></button>
                  {filter && <WheelSettings value={wf} tags={[...new Set(all.flatMap((l) => l.tags ?? []))].sort()} onApply={(f) => { setWf(f); setPage(1); }} onClose={() => setFilter(false)} />}
                </div>
                <div className="flex w-full items-center justify-end gap-3">
                  <button type="button" className={clsx("inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent", PAGER_SIZE, "text-xs px-4 py-2")} onClick={() => setSel([...new Set([...sel, ...list.map((l) => String(l.id))])])}>Select All</button>
                  <button type="button" className={clsx("inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-destructive text-destructive-foreground", PAGER_SIZE, "text-xs px-4 py-2")} onClick={() => setSel([])}>Clear All</button>
                </div>
              </div>
              <ScrollView className="mb-2 min-h-0 px-3">
                <div className="flex flex-col gap-1 pr-2">
                  {list.slice((page - 1) * PER, page * PER).map((l) => { const on = sel.includes(String(l.id)); return (
                    <div key={String(l.id)} role="button" tabIndex={0} onClick={() => toggle(String(l.id))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(String(l.id)); } }} className="flex items-center justify-between px-3 py-1.5 rounded-md transition-colors hover:bg-muted cursor-pointer">
                      <span className="min-w-0 flex-1 truncate text-left text-sm text-secondary-foreground">{l.position ? "#" + l.position : "-"} {l.name}</span>
                      <Box on={on} onClick={() => {}} className="pointer-events-none" />
                    </div>
                  ); })}
                </div>
              </ScrollView>
              <div className="flex items-center justify-center space-x-2">
                <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                {Array.from({ length: pages }, (_, i) => i + 1).map((p) => <button key={p} type="button" className={clsx(PAGER_BASE, p === page ? PAGER_ON : PAGER_OUTLINE, PAGER_SIZE)} onClick={() => setPage(p)}>{p}</button>)}
                <button type="button" className={clsx(PAGER_BASE, PAGER_OUTLINE, PAGER_SIZE)} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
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
                <div className="relative z-10 flex justify-between items-center h-full px-4"><h3 className="clamp-[text-sm-xl-clamp] font-bold text-shadow-3">{l.position ? "#" + l.position + " - " : ""}{l.name}</h3></div>
              </div>
            ); })}
          </div>
        ) : <p className="text-center text-secondary-light italic text-lg">No spins yet.</p>}
      </div>
      {/* AREDL: a full-width button under the history; clearing it says "Spin history reset." */}
      <button type="button" className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 px-4 py-2 w-full max-w-180" onClick={() => { setHistory([]); toast("Spin history reset.", "warn"); }}>Clear Spin History</button>
    </div>
  );
}
