import { ScrollView } from "../components/ui/scroll";
import { Box } from "../components/SettingsDialog";
import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Funnel } from "lucide-react";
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

const COLORS = ["#1f5fe0", "#3478f6", "#5b93f8", "#2a66d9", "#7cb0ff", "#154fc4"];
const PER = 20;

function Wheel() {
  const all = Route.useLoaderData();
  const [sel, setSel] = useSaved<string[]>("wheel-selected", []);
  const [history, setHistory] = useSaved<(string | number)[]>("wheel-history", []);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pendingToo, setPendingToo] = useState(false);
  const [filter, setFilter] = useState(false);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Level | null>(null);
  const spins = useRef(0);
  const list = useMemo(() => all.filter((l) => (pendingToo || !l.pending) && (!q.trim() || l.name.toLowerCase().includes(q.trim().toLowerCase()))), [all, q, pendingToo]);
  const pages = Math.max(1, Math.ceil(list.length / PER));
  const chosen = all.filter((l) => sel.includes(String(l.id)));
  const n = chosen.length, seg = n ? 360 / n : 360;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const spin = () => {
    if (!n || spinning) return;
    const i = Math.floor(Math.random() * n);
    spins.current += 5 + Math.floor(Math.random() * 3);
    // the pointer is at the top; segment i is centred at i*seg+seg/2 from the top, clockwise
    const target = spins.current * 360 + (360 - (i * seg + seg / 2));
    setSpinning(true); setWinner(null); setAngle(target);
    setTimeout(() => { setSpinning(false); setWinner(chosen[i]); setHistory((h) => [chosen[i].id, ...h].slice(0, 50)); }, 5200);
  };
  const r = 180, cx = 200, cy = 200;
  const pt = (a: number) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)];
  return (
    <div className="mt-8 lg:mt-10 flex flex-col items-center justify-center gap-4">
      <div className="bg-background-dark py-8 px-8 rounded-xl shadow-lg w-full max-w-360 backdrop-blur-md text-center">
        <h1 className="text-5xl font-bold text-secondary-foreground mb-6">WHEEL SPINNER</h1>
        <p className="text-lg text-secondary-light mb-6">Select levels, spin the wheel, and let fate decide.</p>
        <div className="flex flex-col lg:flex-row justify-center gap-10 w-full">
          <div className="flex flex-col items-center gap-4 w-full lg:w-1/2">
            {n ? (
              <div className="relative w-full max-w-[400px] aspect-square">
                <svg viewBox="0 0 400 400" className="w-full h-full">
                  <g style={{ transform: "rotate(" + angle + "deg)", transformOrigin: "200px 200px", transition: spinning ? "transform 5s cubic-bezier(0.17,0.67,0.12,0.99)" : "none" }}>
                    {n === 1 ? <circle cx={cx} cy={cy} r={r} fill={COLORS[0]} /> : chosen.map((l, i) => {
                      const [x1, y1] = pt(i * seg), [x2, y2] = pt((i + 1) * seg);
                      return <path key={String(l.id)} d={`M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${seg > 180 ? 1 : 0} 1 ${x2},${y2} Z`} fill={COLORS[i % COLORS.length]} stroke="#111" strokeWidth="1" />;
                    })}
                    {chosen.map((l, i) => { const a = i * seg + seg / 2; return (
                      <text key={"t" + String(l.id)} x={cx} y={cy - r + 18} transform={`rotate(${a} ${cx} ${cy})`} textAnchor="middle" fill="#fff" fontSize={Math.max(8, Math.min(14, 260 / Math.max(n, 1)))} fontWeight="600" style={{ writingMode: n > 10 ? "vertical-rl" : undefined }}>{(l.position ? "#" + l.position + " " : "") + (l.name.length > 16 ? l.name.slice(0, 15) + "…" : l.name)}</text>
                    ); })}
                  </g>
                  <circle cx={cx} cy={cy} r="16" fill="#111" stroke="#fff" strokeWidth="3" />
                  <polygon points="188,6 212,6 200,32" fill="#fff" stroke="#111" strokeWidth="2" />
                </svg>
              </div>
            ) : (
              <p className="text-secondary-light italic mt-4">Please select at least one level to spin.</p>
            )}
            <button type="button" onClick={spin} disabled={!n || spinning} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 mt-4 px-6 py-3 rounded-lg font-semibold transition-opacity">{spinning ? "Spinning..." : "Spin the Wheel"}</button>
            {winner && (
              <div className="text-center">
                <p className="text-secondary-light">The wheel picked</p>
                <Link to="/list/$id" params={{ id: String(winner.id) }} className="text-3xl font-bold text-primary hover:underline">{winner.position ? "#" + winner.position + " - " : ""}{winner.name}</Link>
              </div>
            )}
          </div>
          <div className="w-full lg:w-[40%] max-h-150 flex flex-col gap-4">
            <div className="bg-background-light p-4 rounded-md h-full border border-border flex flex-col">
              <div className="px-1 flex flex-col items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 w-full relative">
                  <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />
                  <button type="button" aria-label="Filters" onClick={() => setFilter((f) => !f)}><Funnel className={clsx("w-8 h-8 hover:text-secondary-foreground cursor-pointer transition-colors", pendingToo ? "text-primary" : "text-secondary-light")} /></button>
                  {filter && (
                    <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border bg-background-light p-3 shadow-lg text-left">
                      <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={pendingToo} onChange={(e) => setPendingToo(e.target.checked)} />Show pending levels</label>
                    </div>
                  )}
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
