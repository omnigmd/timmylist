import { useMemo } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { cn } from "../lib/cn";
import { oneOf, pageNo, useList, useUrl } from "../lib/url";
import { dayTime, useScope, useStaff } from "../lib/staff";
import { Avatar } from "../components/Avatar";
import { Load } from "../components/Load";
import { ListTabs } from "../components/aredl";
import { NotFoundInline } from "../components/NotFound";
import { Pager } from "../components/Picker";
import { RoleTags, ShiftTag, UserTags } from "../components/staff/chips";
import { useStaffForm } from "../components/staff/form";
import { Panel, paged } from "../components/staff/parts";
import { Daily, Donut, bucket, days, none, showDay, useStats, type DayRow, type GroupBy, type Who } from "../components/staff/Charts";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// AREDL's "User statistics": one reviewer's days, their totals and their shifts
export const Route = createFileRoute("/staff/stats/$id")({ component: UserStats });
const OPEN = "inline size-8 hover:text-secondary-light cursor-pointer transition-colors";

function UserStats() {
  const { id } = Route.useParams(), [list, setList] = useList(), { q, data } = useStats(list), { hasScope } = useScope(), [by] = useUrl<GroupBy>("group_by", "review", oneOf("review", "queue"));
  const i = data ? data.who.findIndex((w) => w.name.toLowerCase() === id.toLowerCase() || (w.username || "").toLowerCase() === id.toLowerCase()) : -1, u = i >= 0 ? data!.who[i] : null;
  const all = useMemo(() => (data ? days(data.rows.filter((r) => r[1] === i)) : []), [data, i]);
  return (
    <Panel>
      <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
        <div className="flex max-sm:flex-col gap-2"><h1 className="text-secondary-foreground">User statistics</h1><ListTabs value={list} onChange={setList} /></div>
        {!data ? (q.isError ? <NotFoundInline text={(q.error as Error).message} /> : <div className="p-24"><Load /></div>) : !u ? <NotFoundInline text="This user hasn't reviewed any submissions yet." /> : (
          <>
            <div className="border rounded-xl p-4 px-8 gap-4 flex my-2">
              <Avatar name={u.name} className="size-24 sm:size-32" smallBadge />
              <div>
                <h2>{u.name} <Link to="/profile/user/$name" params={{ name: u.name }} aria-label="Open their profile"><ExternalLink className={OPEN} /></Link></h2>
                <span>{u.username || u.name}</span><p>Role(s)</p><RoleTags items={u.roles as never} />
              </div>
            </div>
            <div className="flex flex-col lg:flex-row w-full gap-2 my-2"><Days rows={all} by={by} /><Donut rows={all.length ? all : undefined} by={by} /></div>
            {hasScope("shift_manage") && <Shifts user={u} />}
          </>
        )}
      </ScrollArea>
    </Panel>
  );
}
function Days({ rows, by }: { rows: DayRow[]; by: GroupBy }) {
  const [, setBy] = useUrl<GroupBy>("group_by", "review", oneOf("review", "queue")), [page, setPage] = useUrl<number>("page", 1, pageNo), p = paged(rows, page, 31), older = p.page < p.pages, newer = p.page > 1;
  const form = useStaffForm({ defaultValues: { group_by: by }, listeners: { onChange: ({ formApi }) => setBy(formApi.state.values.group_by) } });
  // the days in between without a review show as empty
  const full: DayRow[] = []; if (p.rows.length) { const have = new Map(p.rows.map((d) => [d.date, d])), end = Date.parse(p.rows[0].date); for (let t = Date.parse(p.rows[p.rows.length - 1].date); t <= end; t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); full.push(have.get(d) || { date: d, submitted: 0, ...none() }); } }
  const arrow = "h-10 w-10 transition-colors", off = "opacity-50 cursor-not-allowed", on = "cursor-pointer hover:text-secondary-light";
  return (
    <div className="max-lg:w-full lg:w-2/3 rounded-xl border p-3">
      <div className="flex max-sm:flex-col justify-between"><h2 className="text-sm font-medium text-white">Daily reviewed submissions</h2><form.AppField name="group_by">{(x) => <x.DropdownField wrapperClassname="w-fit" hideLabelAndErrors placeholder="Group by" options={["review", "queue"]} optionsDisplay={["Review type", "Queue type"]} />}</form.AppField></div>
      {!rows.length ? <p className="m-auto">This user hasn&apos;t reviewed any submissions yet.</p> : (
        <>
          <Daily rows={bucket(full, "day")} by={by} />
          <div className="flex justify-center gap-2 items-center">
            <ChevronLeft role="button" aria-label="Older" className={cn(arrow, older ? on : off)} onClick={() => older && setPage(p.page + 1)} />
            <p className="text-sm font-medium">{showDay(full[0].date)} - {showDay(full[full.length - 1].date)}</p>
            <ChevronRight role="button" aria-label="Newer" className={cn(arrow, newer ? on : off)} onClick={() => newer && setPage(p.page - 1)} />
          </div>
        </>
      )}
    </div>
  );
}
type Shift = { id: string; user: Who; start: number; end: number; done: number; goal: number; status: string };
function Shifts({ user: u }: { user: Who }) {
  const q = useStaff<{ shifts: Shift[] }>("adGetShifts"), [page, setPage] = useUrl<number>("shifts", 1, pageNo), rows = (q.data?.shifts || []).filter((s) => (s.user?.uid ? s.user.uid === u.uid : s.user?.name === u.name)), p = paged(rows, page, 10), pager = <Pager page={p.page} pages={p.pages} setPage={setPage} />;
  return (
    <div className="border rounded-xl p-4 my-2">
      <h2 className="mb-4">Previous Shifts <Link to="/staff/shifts" search={{ user: u.name, tab: "all" } as never} aria-label="Open in Shifts"><ExternalLink className={OPEN} /></Link></h2>
      <div className="flex flex-col gap-2">
        {pager}
        <DataTable isLoading={q.isPending} rows={p.rows} id={(s) => s.id} columns={[{ head: "Status", cell: (s) => <ShiftTag item={s.status} /> }, { head: "Progress", cell: (s) => s.done + " / " + (s.goal || "-") }, { head: "User", cell: (s) => <UserTags highContrast item={s.user} /> }, { head: "Time", cell: (s) => <div><p>{dayTime(s.start)} - {dayTime(s.end)}</p></div> }]} />
        {pager}
      </div>
    </div>
  );
}
