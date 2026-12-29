import { useMemo } from "react";
import { Navigate, createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";
import { oneOf, useList, useSetUrl, useUrl, type Mode } from "../lib/url";
import type { Level } from "../lib/api";
import { Avatar } from "../components/Avatar";
import { Load } from "../components/Load";
import { ListTabs, Tabs } from "../components/aredl";
import { NotFoundInline } from "../components/NotFound";
import { useStaffForm } from "../components/staff/form";
import { FilterBar, Panel, listParam, paged, useFilters } from "../components/staff/parts";
import { Daily, Distribution, Donut, Numbers, Scatter, TopLevels, bucket, count, days, none, showDay, useStats, utcDay, type Counted, type Decision, type GroupBy, type Grouping, type Totals, type Who } from "../components/staff/Charts";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";
import { DataTable } from "../components/ui/table";

// AREDL's Statistics page: the queue, all records, reviews per day, and who reviewed how much
export const Route = createFileRoute("/staff/stats/")({ component: StatsPage });
const TABS = ["submissions", "records", "daily", "leaderboard"] as const;

function StatsPage() {
  const [list, setList] = useList(), [tab, setTab] = useUrl<(typeof TABS)[number]>("tab", "leaderboard", oneOf(...TABS)), { q, data } = useStats(list);
  if (data && !data.all) return <Navigate to="/staff/stats/$id" params={{ id: data.who.find((w) => w.uid === data.me)?.name || "me" }} search={listParam(list)} replace />;
  const size = list === "classic" ? 50 : 10, total = (l: Counted[], max = Infinity) => l.reduce((n, r) => n + (max === Infinity || (r.level.position && r.level.position <= max) ? r.count : 0), 0);
  const view = (rows: Counted[], what: "submissions" | "records") => {
    const p = what === "submissions";
    return (
      <div className="flex flex-col w-full h-400 gap-2">
        <Numbers list={[[p ? "Total submissions in queue" : "Total records", total(rows)], ["Top 150 " + what, total(rows, 150)], ...(list === "classic" ? [["Top 400 " + what, total(rows, 400)] as [string, number]] : [])]} />
        <div className="flex flex-col lg:flex-row w-full gap-2">
          <TopLevels rows={rows} what={what} percent={p} title={"Levels with most " + what} />
          <Distribution rows={rows} what={what} percent={p} size={size} title={p ? "Submissions queue distribution by level position" : "Records distribution by level position"} />
        </div>
        <Scatter rows={rows} what={what} percent={p} classic={list === "classic"} steps={p ? [1, 3, 5] : [1, 3, 5]} title={p ? "Total Submissions vs. Level's Position" : "Total Records vs. Level's Position"} axis={p ? "Total submissions in queue" : "Total accepted records"} />
      </div>
    );
  };
  return (
    <Panel>
      <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
        <div className="flex w-full flex-col 2xl:flex-row 2xl:justify-between">
          <div className="flex flex-col lg:flex-row"><h1 className="text-secondary-foreground">Statistics</h1><ListTabs value={list} onChange={setList} /></div>
          <div className="flex flex-col">
            <Tabs size="md" className="max-sm:[&>[role=tablist]]:grid max-sm:[&>[role=tablist]]:grid-cols-2 max-sm:[&>[role=tablist]]:gap-y-0" value={tab} onChange={setTab} tabs={[{ value: "submissions", label: "Current Queue" }, { value: "records", label: "All records" }, { value: "daily", label: "Per-day stats" }, { value: "leaderboard", label: "Mod Leaderboard" }]} />
          </div>
        </div>
        {!data ? (q.isError ? <NotFoundInline text={(q.error as Error).message} /> : <div className="p-24"><Load /></div>)
          : tab === "submissions" ? view(data.inQueue, "submissions") : tab === "records" ? view(data.byLevel, "records") : tab === "daily" ? <PerDay data={data} levels={data.levels as Level[]} /> : <Reviewers data={data} list={list} />}
      </ScrollArea>
    </Panel>
  );
}

const GROUPS: Record<Grouping, string> = { day: "Day", week: "Week", month: "Month", year: "Year" };
type DayFilters = { group_by: GroupBy; grouping: Grouping; per_page: number; level: { id: number; name: string } | null };
const DAY_DEF: DayFilters = { group_by: "review", grouping: "day", per_page: 31, level: null };
function PerDay({ data, levels }: { data: { rows: Decision[]; subs: [number, number][] }; levels: Level[] }) {
  const f = useFilters("stats-daily-filters", DAY_DEF), F = f.filters, lv = F.level ? Number(F.level.id) : null;
  const all = useMemo(() => days(data.rows.filter((r) => lv === null || r[3] === lv), data.subs.filter((s) => lv === null || s[1] === lv)), [data, lv]), per = Number(F.per_page) || 31, p = paged(all, f.page, per);
  const can: Grouping[] = ["day", ...(per > 31 ? ["week" as const] : []), ...(per > 90 ? ["month" as const] : []), ...(per >= 3650 ? ["year" as const] : [])], grouping = can.includes(F.grouping) ? F.grouping : "day", rows = bucket(p.rows, grouping), by: GroupBy = F.group_by === "queue" ? "queue" : "review";
  const form = useStaffForm({ defaultValues: { ...F, level: (levels.find((l) => Number(l.id) === lv) || null) as Level | null }, listeners: { onChange: ({ formApi }) => { const v = formApi.state.values; f.set({ ...v, level: v.level ? { id: Number(v.level.id), name: v.level.name } : null }); } } });
  const arrow = "h-10 w-10 transition-colors", off = "opacity-50 cursor-not-allowed", on = "cursor-pointer hover:text-secondary-light", older = p.page < p.pages, newer = p.page > 1;
  return (
    <div>
      <div className="flex flex-col lg:flex-row w-full gap-2 my-2">
        <div className="max-lg:w-full lg:w-2/3 rounded-xl border p-3">
          <div className="flex max-sm:flex-col justify-between">
            <h2 className="text-sm font-medium text-white">Daily reviewed submissions</h2>
            <div className="flex flex-wrap gap-2 items-center">
              <form.AppField name="group_by">{(x) => <x.DropdownField wrapperClassname="w-fit" hideLabelAndErrors placeholder="Group by" options={["review", "queue"]} optionsDisplay={["Review type", "Queue type"]} />}</form.AppField>
              <form.AppField name="grouping">{(x) => <x.DropdownField wrapperClassname="w-fit" hideLabelAndErrors placeholder="Group by" options={can} optionsDisplay={can.map((g) => GROUPS[g])} />}</form.AppField>
              <form.AppField name="per_page">{(x) => <x.DropdownField wrapperClassname="w-fit" hideLabelAndErrors placeholder="Time range" options={[14, 31, 90, 365, 3650]} optionsDisplay={["2 weeks", "1 month", "3 months", "1 year", "10 years"]} />}</form.AppField>
              <form.AppField name="level">{(x) => <x.LevelField levels={levels} wrapperClassname="w-fit" hideLabelAndErrors placeholder="Filter by Level" />}</form.AppField>
            </div>
          </div>
          <Daily rows={rows} by={by} grouping={grouping} submitted titles={(b) => (b.from === b.to ? showDay(b.from) : showDay(b.from) + " - " + showDay(b.to))} />
          <div className="flex justify-center gap-2 items-center justify-self-center">
            <ChevronLeft role="button" aria-label="Older" className={cn(arrow, older ? on : off)} onClick={() => older && f.setPage(p.page + 1)} />
            <p className="text-sm font-medium">{showDay(rows[0]?.from || "")} - {showDay(rows[rows.length - 1]?.to || "")}</p>
            <ChevronRight role="button" aria-label="Newer" className={cn(arrow, newer ? on : off)} onClick={() => newer && f.setPage(p.page - 1)} />
          </div>
        </div>
        <Donut rows={p.rows} by={by} />
      </div>
      <DataTable rows={p.rows} id={(d) => d.date} noHeadOnMobile
        columns={[
          { head: "Date", cell: (d) => showDay(d.date) }, { head: "Accepted", cell: (d) => d.accepted }, { head: "Denied", cell: (d) => d.denied }, { head: "Under Consideration", cell: (d) => d.under_consideration },
          { head: "Total Reviewed", cell: (d) => { const k = d.reviewed_via_queue + d.reviewed_outside_queue; return d.reviewed + (k > 0 ? " (" + Math.floor((d.reviewed_via_queue / k) * 100) + "% via queue)" : ""); } },
          { head: "New submissions", cell: (d) => d.submitted },
        ]}
        mobileRow={(d) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between"><h3>{showDay(d.date)}</h3></div>
            <p className="text-xs">New submissions: {d.submitted}</p>
            <div className="flex flex-col items-end"><p className="text-xs">Total Reviewed: {d.reviewed} ({d.accepted} Accepted, {d.denied} Denied, {d.under_consideration} UC) ({d.reviewed_via_queue} via queue, {d.reviewed_outside_queue} outside queue)</p><Separator /></div>
          </div>
        )} />
    </div>
  );
}

type RevFilters = { only_active: boolean; since: string | null; until: string | null };
const REV_DEF: RevFilters = { only_active: true, since: null, until: null };
function Reviewers({ data, list }: { data: { rows: Decision[]; who: Who[] }; list: Mode }) {
  const f = useFilters("stats-leaderboard-filters", REV_DEF), F = f.filters, setUrl = useSetUrl();
  const rows = useMemo(() => {
    const m = new Map<number, Totals & { user: Who }>();
    for (const r of data.rows) { const d = utcDay(r[0]), u = data.who[r[1]]; if ((F.since && d < F.since) || (F.until && d > F.until) || (F.only_active && !u.staff)) continue; let o = m.get(r[1]); if (!o) m.set(r[1], (o = { ...none(), user: u })); count(o, r); }
    return [...m.values()].sort((a, b) => b.reviewed - a.reviewed).map((r, i) => ({ ...r, i }));
  }, [data, F.since, F.until, F.only_active]);
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } });
  const person = (u: Who) => <div className="flex gap-2"><Avatar name={u.name} className="size-9 mr-1" /><div className="flex flex-col gap-1"><p className="text-base/1">{u.name}</p><p className="text-xs/1 text-muted-foreground">{u.username || u.name}</p></div></div>;
  return (
    <div>
      <FilterBar onReset={() => { f.reset(); setUrl({ page: undefined }); form.reset(REV_DEF); }}>
        <form.AppField name="only_active">{(x) => <x.DropdownBooleanField label="Include staff members" placeholder="" optionEnabled="Only current staff" optionDisabled="Current and former staff" />}</form.AppField>
        <form.AppField name="since">{(x) => <x.DateField label="Only count data since" placeholder="All" />}</form.AppField>
        <form.AppField name="until">{(x) => <x.DateField label="Only count data until" placeholder="All" />}</form.AppField>
      </FilterBar>
      <DataTable rows={rows} id={(r) => r.user.uid || r.user.name} rowClass={(r) => (r.i % 2 === 1 ? "bg-background-semilight" : "")} noHeadOnMobile link={(r) => ({ to: "/staff/stats/$id", params: { id: r.user.name }, search: listParam(list) })}
        columns={[{ head: "Rank", cell: (r) => <span>#{r.i + 1}</span> }, { head: "Reviewer", cell: (r) => person(r.user) }, { head: "Accepted", cell: (r) => r.accepted }, { head: "Denied", cell: (r) => r.denied }, { head: "Under Consideration", cell: (r) => r.under_consideration }, { head: "Total", cell: (r) => r.reviewed }]}
        mobileRow={(r) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between">
              <div className="flex flex-col gap-1"><h3 className="text-primary text-2xl font-semibold">#{r.i + 1}</h3>{person(r.user)}</div>
              <div className="flex flex-col items-end"><p className="text-sm font-semibold text-right">Total: {r.reviewed}</p><p className="text-xs text-right text-secondary-light">Accepted: {r.accepted}</p><p className="text-xs text-right text-secondary-light">Denied: {r.denied}</p><p className="text-xs text-right text-secondary-light">UC: {r.under_consideration}</p></div>
            </div>
          </div>
        )} />
    </div>
  );
}
