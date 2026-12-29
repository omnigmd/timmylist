// AREDL's statistics charts. The chart library (recharts, the one AREDL uses) only loads on these pages.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type * as Recharts from "recharts";
import type { Mode } from "../../lib/url";
import { useLevels, useStaff, type StaffLevel, type StaffUser } from "../../lib/staff";
import { ScrollArea } from "../ui/scroll";
import { Separator } from "../ui/separator";

type Lib = typeof Recharts;
let lib: Lib | null = null, loading: Promise<Lib> | null = null;
export function useRecharts(): Lib | null {
  const [v, setV] = useState(lib);
  useEffect(() => { if (v) return; let on = true; (loading ??= import("recharts").then((m) => (lib = m))).then((m) => { if (on) setV(m); }); return () => { on = false; }; }, [v]);
  return v;
}
const BLUE = "hsl(var(--primary))", SMALL = { fontSize: 10 };
const Tooltip = ({ title, children }: { title: ReactNode; children: ReactNode }) => <div className="rounded-lg border bg-background-semilight p-3 text-sm shadow-sm"><div className="mb-1 font-medium text-white">{title}</div>{children}</div>;
type TipProps = { active?: boolean; payload?: readonly { payload?: unknown }[] };

/** how many things (submissions or records) every level has */
export type Counted = { level: StaffLevel; count: number };
type Row = { id?: string | number; name: string; position?: number; count: number; levels?: number; percent?: number };
type Common = { rows: Counted[]; /** "submissions" or "records" */ what: string; title: string; percent?: boolean };
/** all charts of one kind add the same lines to their pop-up */
const Info = ({ active, payload, what }: TipProps & { what: string }) => {
  const r = active && payload?.length ? (payload[0].payload as Row) : null; if (!r) return null;
  return <Tooltip title={r.name}><Separator /><p>{r.count} {what}</p>{r.levels !== undefined && <p>{r.levels} levels</p>}{r.percent !== undefined && <p><span>{r.percent.toFixed(2)}%</span> of the total queue</p>}</Tooltip>;
};
const Card = ({ title, className = "w-full rounded-xl border p-3", children }: { title: string; className?: string; children: ReactNode }) => <div className={className}><h2 className="text-sm font-medium text-white">{title}</h2>{children}</div>;
const nice = (max: number) => { const step = [1, 2, 5, 10, 25, 50, 100, 250, 500].find((n) => max / n <= 7) || 1000; return Array.from({ length: Math.floor(max / step) }, (_, i) => (i + 1) * step); };

/** "Levels with most ..." */
export function TopLevels({ rows, what, title, percent }: Common) {
  const C = useRecharts(), total = rows.reduce((n, r) => n + r.count, 0); if (!C) return null;
  const data: Row[] = [...rows].sort((a, b) => b.count - a.count).slice(0, 30).map((r) => ({ id: r.level.id, name: (r.level.position ? "#" + r.level.position + " - " : "") + r.level.name, count: r.count, percent: percent ? (r.count / total) * 100 : undefined }));
  return (
    <Card title={title}>
      <ScrollArea className="h-100 w-full" viewportClassName="px-0">
        <C.ResponsiveContainer width="100%" height={Math.max(160, Math.min(600, 40 + data.length * 28))}>
          <C.BarChart data={data} layout="vertical" margin={{ right: 16, left: 16 }}>
            <C.CartesianGrid strokeDasharray="3 3" /><C.XAxis type="number" orientation="top" allowDecimals={false} /><C.YAxis type="category" dataKey="name" width={150} interval={0} tick={SMALL} />
            <C.Tooltip content={(p) => <Info {...(p as TipProps)} what={what} />} cursor={{ fillOpacity: 0.35 }} /><C.Bar dataKey="count" fill={BLUE} maxBarSize={40} />
          </C.BarChart>
        </C.ResponsiveContainer>
      </ScrollArea>
    </Card>
  );
}
/** "... distribution by level position": AREDL puts 50 levels in a bar (10 on the platformer list); a shorter list gets smaller groups */
export function Distribution({ rows, what, title, percent, size }: Common & { size: number }) {
  const C = useRecharts(), on = rows.filter((r) => r.level.position), off = rows.filter((r) => !r.level.position), max = Math.max(1, ...on.map((r) => r.level.position!)), total = rows.reduce((n, r) => n + r.count, 0); if (!C) return null;
  const per = [size, 25, 10, 5, 2, 1].find((n) => n <= size && max / n >= 8) || 1, data: Row[] = Array.from({ length: Math.max(1, Math.ceil(max / per)) }, (_, i) => ({ name: per === 1 ? "#" + (i + 1) : i * per + 1 + "-" + (i + 1) * per, count: 0, levels: 0 }));
  for (const r of on) { const g = data[Math.floor((r.level.position! - 1) / per)]; g.count += r.count; g.levels! += 1; }
  if (off.length) data.push({ name: "Other", count: off.reduce((n, r) => n + r.count, 0), levels: off.length });
  if (percent) for (const g of data) g.percent = total ? (g.count / total) * 100 : 0;
  return (
    <Card title={title}>
      <C.ResponsiveContainer width="100%" height={400}>
        <C.BarChart data={data} margin={{ top: 8 }}>
          <C.CartesianGrid strokeDasharray="3 3" /><C.XAxis dataKey="name" tick={SMALL} interval={0} angle={-35} textAnchor="end" height={48} /><C.YAxis tick={SMALL} allowDecimals={false} />
          <C.Tooltip cursor={{ fillOpacity: 0.35 }} content={(p) => <Info {...(p as TipProps)} what={what} />} /><C.Bar dataKey="count" fill={BLUE} />
        </C.BarChart>
      </C.ResponsiveContainer>
    </Card>
  );
}
/** "Total ... vs. Level's Position", on a log scale */
export function Scatter({ rows, what, title, percent, axis, steps, classic }: Common & { axis: string; steps: number[]; classic: boolean }) {
  const C = useRecharts(); if (!C) return null; const total = rows.reduce((n, r) => n + r.count, 0);
  const data: Row[] = rows.filter((r) => r.level.position).map((r) => ({ id: r.level.id, name: "#" + r.level.position + " - " + r.level.name, position: r.level.position!, count: Math.max(1, r.count), percent: percent ? (r.count / total) * 100 : undefined }));
  const top = Math.max(1, ...data.map((d) => d.count)), all = Array.from({ length: 12 }, (_, e) => steps.map((s) => s * 10 ** e)).flat(), ys = all.filter((n) => n <= Math.max(5, top)); if (!ys.length || ys[ys.length - 1] < top) ys.push(all.find((n) => n > top)!);
  const xs = nice(Math.max(1, ...data.map((d) => d.position!)));
  return (
    <Card title={title} className="h-200 w-full rounded-xl border p-3">
      <C.ResponsiveContainer width="100%" height="100%">
        <C.ScatterChart margin={{ top: 10, bottom: 30, right: 10 }}>
          <C.CartesianGrid strokeDasharray="3 3" horizontalValues={ys} verticalValues={xs} />
          <C.XAxis type="number" dataKey="position" label={{ value: "Level Position", dy: 10 }} ticks={xs} domain={[1, "dataMax"]} />
          <C.YAxis type="number" dataKey="count" scale="log" label={{ value: axis, angle: -90, dx: -20 }} ticks={ys} domain={[1, ys[ys.length - 1]]} />
          {classic && [150, 400].map((x) => <C.ReferenceLine key={x} x={x} stroke={BLUE} strokeDasharray="8 4" label={{ value: "TOP " + x, position: "insideTopRight", fill: BLUE }} />)}
          <C.Tooltip content={(p) => <Info {...(p as TipProps)} what={what} />} cursor={{ strokeDasharray: "3 3" }} /><C.Scatter data={data} fill={BLUE} />
        </C.ScatterChart>
      </C.ResponsiveContainer>
    </Card>
  );
}
/** the box with the big numbers on top */
export const Numbers = ({ list }: { list: [string, number][] }) => (
  <div className="p-3 border rounded-xl">
    <h2 className="text-sm font-medium text-secondary-foreground">Summary</h2>
    <div className="flex flex-row flex-wrap gap-8 border-t w-fit mt-2 pt-2">{list.map(([name, n]) => <div key={name}><h3>{name}</h3><p className="text-3xl font-bold">{n}</p></div>)}</div>
  </div>
);

// ---------- reviewed submissions per day and per reviewer ----------
export type Totals = { accepted: number; denied: number; under_consideration: number; reviewed: number; reviewed_via_queue: number; reviewed_outside_queue: number; reviewed_unknown: number };
export type DayRow = Totals & { date: string; submitted: number };
export type GroupBy = "review" | "queue";
export const none = (): Totals => ({ accepted: 0, denied: 0, under_consideration: 0, reviewed: 0, reviewed_via_queue: 0, reviewed_outside_queue: 0, reviewed_unknown: 0 });
/** [when, who, 0 accepted / 1 denied / 2 under consideration, level, 1 claimed through the queue / 0 opened directly / null not known] */
export type Decision = [number, number, 0 | 1 | 2, number, 0 | 1 | null];
export function count(o: Totals, d: Decision) { o.reviewed++; if (d[2] === 0) o.accepted++; else if (d[2] === 1) o.denied++; else o.under_consideration++; if (d[4] === 1) o.reviewed_via_queue++; else if (d[4] === 0) o.reviewed_outside_queue++; else o.reviewed_unknown++; }
export const SERIES: Record<GroupBy, { key: keyof Totals; name: string; fill: string }[]> = {
  review: [{ key: "denied", name: "Denied", fill: "hsl(var(--destructive))" }, { key: "under_consideration", name: "Under consideration", fill: "hsl(var(--claimed))" }, { key: "accepted", name: "Accepted", fill: "hsl(var(--confirm))" }],
  queue: [{ key: "reviewed_via_queue", name: "Via queue", fill: "hsl(var(--confirm-light))" }, { key: "reviewed_outside_queue", name: "Outside queue", fill: "hsl(var(--claimed))" }, { key: "reviewed_unknown", name: "Unknown", fill: "hsl(var(--muted-foreground))" }],
};
const utc = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { timeZone: "UTC", ...o });
export const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);
export const showDay = (d: string) => (d ? utc(d, {}) : "");
export type Grouping = "day" | "week" | "month" | "year";
export type Bucket = DayRow & { from: string; to: string };
/** puts days together to weeks, months or years, oldest first */
export function bucket(days: DayRow[], g: Grouping): Bucket[] {
  const m = new Map<string, Bucket>();
  for (const d of days) {
    const x = new Date(d.date + "T00:00:00Z"); if (g === "week") x.setUTCDate(x.getUTCDate() - (x.getUTCDay() || 7) + 1); if (g === "month") x.setUTCDate(1); if (g === "year") x.setUTCMonth(0, 1);
    const k = x.toISOString().slice(0, 10), o = m.get(k); if (!o) { m.set(k, { ...d, date: k, from: d.date, to: d.date }); continue; }
    if (d.date < o.from) o.from = d.date; if (d.date > o.to) o.to = d.date; for (const f of ["submitted", ...Object.keys(none())] as (keyof Totals | "submitted")[]) o[f] += d[f];
  }
  return [...m.values()].sort((a, b) => (a.from < b.from ? -1 : 1));
}
/** the stacked bars */
export function Daily({ rows, by, grouping = "day", submitted, titles }: { rows: Bucket[]; by: GroupBy; grouping?: Grouping; /** also how many were sent in */ submitted?: boolean; titles?: (b: Bucket) => string }) {
  const C = useRecharts(); if (!C) return <div className="h-105" />;
  const tick = (d: string) => (grouping === "year" ? d.slice(0, 4) : utc(d, grouping === "month" ? { month: "short", year: "2-digit" } : { month: "short", day: "2-digit" }));
  return (
    <C.ResponsiveContainer width="100%" height={420}>
      <C.BarChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
        <C.CartesianGrid strokeDasharray="3 3" /><C.XAxis dataKey="date" tick={SMALL} tickFormatter={tick} /><C.YAxis tick={SMALL} allowDecimals={false} />
        <C.Tooltip cursor={{ fillOpacity: 0.35 }} content={(p) => {
          const r = p.active && p.payload?.length ? (p.payload[0].payload as Bucket) : null; if (!r) return null;
          return <Tooltip title={titles ? titles(r) : r.date}><Separator className="my-2" />{SERIES[by].map((s) => <p key={s.key}>{s.name}: {r[s.key]}</p>)}<Separator className="my-2" /><p>Total reviewed: {r.reviewed}</p>{submitted && <p>New submissions: {r.submitted}</p>}</Tooltip>;
        }} />
        <C.Legend />{SERIES[by].map((s) => <C.Bar key={s.key} dataKey={s.key} name={s.name} stackId="reviewed" fill={s.fill} />)}{submitted && <C.Bar dataKey="submitted" name="Submitted" fill="hsl(var(--pending))" />}
      </C.BarChart>
    </C.ResponsiveContainer>
  );
}
/** "Total reviewed submissions": a donut with the numbers under it */
export function Donut({ rows, by }: { rows?: Totals[]; by: GroupBy }) {
  const C = useRecharts(); if (!C) return null; const all = (rows || []).reduce((n, r) => n + r.reviewed, 0), data = SERIES[by].map((s) => { const value = (rows || []).reduce((n, r) => n + r[s.key], 0); return { name: s.name, value, percent: all ? (value / all) * 100 : 0, fill: s.fill }; });
  return (
    <Card title="Total reviewed submissions" className="max-lg:w-full lg:w-1/3 rounded-xl border p-3">
      {rows ? (
        <>
          <C.ResponsiveContainer width="100%" height={320}>
            <C.PieChart>
              <C.Tooltip content={(p) => { const r = p.active && p.payload?.length ? (p.payload[0].payload as (typeof data)[0]) : null; return r && <Tooltip title={r.name}><Separator className="my-2" /><p>Total: {r.value.toLocaleString()}</p><span>{r.percent.toFixed(2)}%</span></Tooltip>; }} />
              <C.Legend /><C.Pie data={data} dataKey="value" nameKey="name" innerRadius="35%" outerRadius="95%" paddingAngle={2} stroke="none" isAnimationActive={false} />
            </C.PieChart>
          </C.ResponsiveContainer>
          <div className="flex justify-center flex-wrap gap-4">{data.map((d) => <div key={d.name} className="p-2"><h3 className="border-b mb-1">{d.name}</h3><p className="text-3xl font-bold">{d.value}</p></div>)}</div>
        </>
      ) : <p className="m-auto">This user hasn&apos;t reviewed any submissions yet.</p>}
    </Card>
  );
}

export type Who = StaffUser & { staff: boolean; roles: { id: string; name: string }[]; last: number };
export type Stats = { all: boolean; me: string; who: Who[]; rows: Decision[]; subs: [number, number][]; queue: [number, number][]; records: [number, number][] };
/** the statistics, with every level's list: what a decision of a level that is gone belongs to is not known, it counts as classic */
export function useStats(list: Mode) {
  const q = useStaff<Stats>("adGetStats"), classic = useLevels("classic"), plat = useLevels("platformer");
  const data = useMemo(() => {
    if (!q.data) return null; const p = new Set(plat.map((l) => Number(l.id))), mine = (l: number) => p.has(l) === (list === "platformer"), lv = new Map((list === "platformer" ? plat : classic).map((l) => [Number(l.id), l as StaffLevel]));
    const levels = (l: [number, number][]): Counted[] => l.filter(([id]) => lv.has(id)).map(([id, n]) => ({ level: lv.get(id)!, count: n }));
    return { ...q.data, rows: q.data.rows.filter((r) => mine(r[3])), subs: q.data.subs.filter((s) => mine(s[1])), levels: list === "platformer" ? plat : classic, inQueue: levels(q.data.queue), byLevel: levels(q.data.records) };
  }, [q.data, classic, plat, list]);
  return { q, data };
}
/** one row for every day (in UTC, like AREDL) something was reviewed or sent in, newest first */
export function days(rows: Decision[], subs: [number, number][] = []): DayRow[] {
  const m = new Map<string, DayRow>(), at = (t: number) => { const d = utcDay(t); let o = m.get(d); if (!o) m.set(d, (o = { date: d, submitted: 0, ...none() })); return o; };
  for (const r of rows) count(at(r[0]), r); for (const s of subs) if (s[0]) at(s[0]).submitted++;
  return [...m.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

