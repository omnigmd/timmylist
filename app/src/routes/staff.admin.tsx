import { Suspense, lazy, useMemo, useState, type ReactNode } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Lock, LockOpen } from "lucide-react";
import { z } from "zod";
import { cn } from "../lib/cn";
import { oneOf, useList, useUrl, type Mode } from "../lib/url";
import { dayTime, useLevels, useScope, useStaff, useStaffSave, type ClanRef, type Role, type StaffUser } from "../lib/staff";
import type { Level } from "../lib/api";
import { Load } from "../components/Load";
import { Pager } from "../components/Picker";
import { ListTabs, Tabs } from "../components/aredl";
import { NotFoundInline } from "../components/NotFound";
import { Confirm, Dialog } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { STATUS, UserTags } from "../components/staff/chips";
import { BackupCard } from "../components/staff/Backup";
import { FilterBar, listName, listParam, paged, useFilters } from "../components/staff/parts";
import { ENTITIES, diffOf, kindOf, namesOf, type Action, type LogEntry } from "../components/staff/logs";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// AREDL's Admin page: maintenance, submission settings and the audit log
export const Route = createFileRoute("/staff/admin")({ component: Admin });
const Diff = lazy(() => import("virtual-react-json-diff").then((m) => ({ default: m.VirtualDiffViewer })));

function Admin() {
  const { hasScope } = useScope(), maint = hasScope("maintenance_run"), subs = hasScope("submission_status_manage"), logs = hasScope("view_audit_log");
  const tabs = [...(maint ? [{ value: "maintenance", label: "Maintenance" }] : []), ...(subs ? [{ value: "submissions", label: "Submission Settings" }] : []), ...(logs ? [{ value: "logs", label: "Audit Logs" }] : [])], [want, setTab] = useUrl<string>("tab", tabs[0]?.value || "logs", oneOf("maintenance", "submissions", "logs"));
  const tab = tabs.some((t) => t.value === want) ? want : tabs[0]?.value || "logs";
  return (
    <main className="h-full flex justify-center">
      <div className="w-full h-full bg-background-dark rounded-2xl py-4">
        <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
          <div className="flex flex-col gap-4">
            <h1 className="text-secondary-foreground">{maint || subs ? "Admin" : "Audit Logs"}</h1>
            {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} />}
            <div>{tab === "maintenance" && maint ? <Maintenance /> : tab === "submissions" && subs ? <SubmissionSettings /> : logs ? <Logs /> : null}</div>
          </div>
        </ScrollArea>
      </div>
    </main>
  );
}

const Card = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <div className="bg-background-darker rounded-xl p-4 w-xl max-w-full h-64 flex flex-col justify-between"><div><h2 className="mb-2">{title}</h2><p className="text-secondary-light">{text}</p></div>{children}</div>
);
function Maintenance() {
  const { admin } = useScope();
  const stats = useStaffSave<Record<string, never>, { added: number }>("adStatsMake", { loading: "Rebuilding submissions statistics...", error: "Failed to rebuild submissions statistics: ", success: (r) => "Submissions statistics rebuilt successfully" + (r.added ? " (" + r.added + " reviews added)" : "") });
  const clean = useStaffSave<Record<string, never>, { notes: number; claims: number; shifts: number; bans: number }>("adCleanup", { loading: "Cleaning up ...", error: "Failed to run cleanup: ", success: (r) => "Cleanup ran successfully (Deleted " + r.notes + " notifications, set " + r.claims + " claimed submissions back to pending, expired " + r.shifts + " shifts, expired " + r.bans + " bans)" });
  const make = useStaffSave<{ date?: string }, { created: number; date: string }>("adShiftsMake", { loading: "Creating shifts...", error: "Failed to create shifts: ", success: (r) => "Successfully created " + r.created + " shifts for " + r.date });
  const form = useStaffForm({ defaultValues: { date: null as string | null }, onSubmit: ({ value }) => make.mutateAsync(value.date ? { date: value.date } : {}).catch(() => {}) });
  return (
    <div className="flex flex-wrap py-2 gap-4 mt-4">
      <Card title="Submission Statistics Rebuild" text="Regenerates the full submission statistics based on the current submission history entries."><Button disabled={stats.isPending} className="w-fit self-end" onClick={() => stats.mutate({})}>Rebuild</Button></Card>
      <Card title="Run Cleanup" text="Clean up old notifications, set inactive claimed submissions back to pending, expire shifts and bans that are past their end date."><Button disabled={clean.isPending} className="w-fit self-end" onClick={() => clean.mutate({})}>Run Cleanup</Button></Card>
      <Card title="Create Shifts" text="Generates shifts for the specified date based on the current shifts planning">
        <FieldsDisabledProvider value={make.isPending}>
          <form className="flex justify-between items-end" onSubmit={submits(form)}><form.AppField name="date">{(x) => <x.DateField label="Date" placeholder="Select a date" />}</form.AppField><form.AppForm><form.SubscribeButton label="Create Shifts" /></form.AppForm></form>
        </FieldsDisabledProvider>
      </Card>
      {admin && <BackupCard />}
    </div>
  );
}

type Setting = { open: boolean; full: number; prio: number; by: string };
function SubmissionSettings() {
  const [list, setList] = useList(), q = useStaff<Record<Mode, Setting>>("adGetSettings"), v = q.data?.[list];
  return (
    <div className="flex flex-col gap-4 py-4 items-center w-full">
      <ListTabs value={list} onChange={setList} />
      {v ? <SettingsForm key={list + JSON.stringify(v)} list={list} v={v} /> : <div className="p-12">{q.isError ? <NotFoundInline text={(q.error as Error).message} /> : <Load />}</div>}
    </div>
  );
}
function SettingsForm({ list, v }: { list: Mode; v: Setting }) {
  const [asking, setAsking] = useState(false), save = useStaffSave<Record<string, unknown>>("adSettingsSave", { loading: "Updating submission settings...", error: "Failed to update submission settings: ", success: "Submission settings updated successfully" }), Icon = v.open ? Lock : LockOpen;
  const form = useStaffForm({ defaultValues: { full: v.full, prio: v.prio }, onSubmit: ({ value }) => save.mutateAsync({ list, ...value }).catch(() => {}) });
  return (
    <>
      <div className="bg-background-darker rounded-xl p-4 flex flex-col gap-4">
        <h2>Submission status</h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>{listName(list)} submissions are currently <span className={v.open ? "font-bold text-confirm" : "font-bold text-destructive"}>{v.open ? "open" : "closed"}.</span></p>
          <Button disabled={save.isPending} variant={v.open ? "destructive" : "confirm"} onClick={() => setAsking(true)}><Icon />{v.open ? "Close" : "Open"} submissions</Button>
        </div>
      </div>
      <div className="bg-background-darker rounded-xl p-4 flex flex-col gap-4 max-w-2xl">
        <h2>Claim settings</h2>
        <FieldsDisabledProvider value={save.isPending}>
          <form className="flex flex-col gap-4" onSubmit={submits(form)}>
            <form.AppField name="full">{(x) => <x.SliderField label="Raw footage queue percentage" labelNotes={'How likely a regular reviewer is to get a submission from the "full" queue (which includes raw footage and URs), compared to from the "shadows" queue (which only includes pending submissions without raw footage) when claiming.'} unit="%" />}</form.AppField>
            <form.AppField name="prio">{(x) => <x.SliderField label="Priority queue percentage" labelNotes="How likely a regular or shadow reviewer is to get a priority submission when claiming." unit="%" />}</form.AppField>
            <form.Subscribe selector={(s) => s.isDefaultValue}>{(same) => (
              <FieldsDisabledProvider value={save.isPending || same}>
                <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={save.isPending || same} onClick={() => form.reset()}>Reset</Button><form.AppForm><form.SubscribeButton label="Save settings" /></form.AppForm></div>
              </FieldsDisabledProvider>
            )}</form.Subscribe>
          </form>
        </FieldsDisabledProvider>
      </div>
      {v.by && <div className="text-secondary-light text-sm">Last updated by <UserTags item={{ name: v.by }} /></div>}
      {asking && <Confirm title={v.open ? "Close submissions" : "Open submissions"} text={"Are you sure you want to " + (v.open ? "close " : "open ") + list + " submissions?"} destructive={v.open} onClose={() => setAsking(false)} onConfirm={() => save.mutate({ list, open: !v.open })} />}
    </>
  );
}

type Filters = { listFilter: Mode | null; actionTypeFilter: Action | null; entityTypeFilter: string | null; actorFilter: string | null; entityFilter: string | null };
const DEF: Filters = { listFilter: null, actionTypeFilter: null, entityTypeFilter: null, actorFilter: null, entityFilter: null };
const GLOBAL = ["Clan", "ClanMember", "User", "Shift", "Role", "RoleUser", "UserBan", "MergeRequest", "Badge", "PendingLevel", "Backup", "Website"], LEVELS = ["Level", "LevelCustomCopy", "LevelNote", "LevelUpdate"], PEOPLE = ["User", "Shift", "Record", "Submission", "UserBan", "ClanMember", "RoleUser", "Badge", "MergeRequest"];
const COLOR: Record<Action, string> = { Create: STATUS.Confirm, Update: STATUS.Claimed, Delete: STATUS.Destructive };
const box = (on: boolean) => cn("bg-background-dark px-2 py-1 rounded-md w-fit border-secondary-light border", on && "hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer");
function Logs() {
  const q = useStaff<{ log: LogEntry[] }>("adGetLog"), f = useFilters("audit-log-filters", DEF), F = f.filters, classic = useLevels("classic"), plat = useLevels("platformer"), [diff, setDiff] = useState<ReturnType<typeof diffOf>>(null);
  const byName = useMemo(() => new Map([...classic, ...plat].map((l) => [l.name.toLowerCase(), l])), [classic, plat]);
  const found = (q.data?.log || []).filter((e) => {
    const [type, action] = kindOf(e.act), n = namesOf(e), k = (F.entityFilter || "").toLowerCase();
    return (!F.listFilter || ((GLOBAL.includes(type) ? "" : e.l === "p" ? "platformer" : "classic") === F.listFilter)) && (!F.actionTypeFilter || F.actionTypeFilter === action) && (!F.entityTypeFilter || F.entityTypeFilter === type) && (!F.actorFilter || e.by.toLowerCase() === F.actorFilter.toLowerCase()) && (!k || [n.user, n.level, n.entity, n.parent].some((x) => (x || "").toLowerCase() === k));
  }), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const link = (text: string, to: ReactNode) => (text ? to : "None");
  const Thing = ({ text, user, level }: { text: string; user?: string; level?: string }) => {
    const l = level ? byName.get(level.toLowerCase()) : null;
    return user ? <Link to="/profile/user/$name" params={{ name: user }}><p className={box(true)}>{text}</p></Link> : l ? <Link to="/list/$id" params={{ id: String(l.id) }} search={listParam(l.platformer ? "platformer" : "classic")}><p className={box(true)}>{text}</p></Link> : <p className={box(false)}>{text}</p>;
  };
  const cells = {
    entity: (e: LogEntry) => { const n = namesOf(e), l = n.record && n.level ? byName.get(n.level.toLowerCase()) : null; return l && n.user && kindOf(e.act)[1] !== "Delete" ? <Link to="/staff/records/$id" params={{ id: l.id + "~" + n.user.toLowerCase() }} search={listParam(e.l === "p" ? "platformer" : "classic")}><p className={box(true)}>{n.entity}</p></Link> : <Thing text={n.entity} user={n.user && n.user === n.entity ? n.user : undefined} level={n.level && n.level === n.entity ? n.level : undefined} />; },
    parent: (e: LogEntry) => { const n = namesOf(e); return link(n.parent, <Thing text={n.parent} user={n.user === n.parent ? n.user : undefined} level={n.level === n.parent ? n.level : undefined} />); },
    action: (e: LogEntry) => { const a = kindOf(e.act)[1]; return <p className={cn("w-fit rounded-sm px-2 py-1 font-medium", COLOR[a])}>{a}</p>; },
    diff: (e: LogEntry) => { const d = diffOf(e); return d && <Button onClick={() => setDiff(d)}>Show Diff</Button>; },
    list: (e: LogEntry) => (GLOBAL.includes(kindOf(e.act)[0]) ? "N/A" : listName(e.l === "p" ? "platformer" : "classic")),
    actor: (e: LogEntry) => (e.by ? <UserTags highContrast item={{ name: e.by }} /> : "Automated"),
  };
  return (
    <>
      <LogFilters filters={F} set={f.set} reset={f.reset} levels={[...classic, ...plat]} />
      <div className="flex justify-between items-center py-2">{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(e) => e.id} rowClass={() => "hover:bg-transparent"} noHeadOnMobile
        columns={[{ head: "Entity Type", cell: (e) => <p>{kindOf(e.act)[0]}</p> }, { head: "List", cell: (e) => <p>{cells.list(e)}</p> }, { head: "Entity", cell: cells.entity }, { head: "Parent Entity", cell: cells.parent }, { head: "Action", cell: cells.action }, { head: "Actor", cell: cells.actor }, { head: "Changes", cell: cells.diff }, { head: "Timestamp", cell: (e) => <p>{dayTime(e.t)}</p> }]} />
      <div className="py-2">{pager}</div>
      {diff && (
        <Dialog title="Diff Viewer" sub="View changes made to this entity." className="w-6xl" onClose={() => setDiff(null)}>
          <Suspense fallback={<div className="p-24"><Load /></div>}><Diff className="pointer-events-auto w-full" oldValue={diff.before} newValue={diff.after} height={600} miniMapWidth={10} inlineDiffOptions={{ mode: "word" }} theme="github-dark" /></Suspense>
        </Dialog>
      )}
    </>
  );
}
function LogFilters({ filters: F, set, reset, levels }: { filters: Filters; set: (p: Partial<Filters>) => void; reset: () => void; levels: Level[] }) {
  type V = { listFilter: Mode | null; actionTypeFilter: string | null; entityTypeFilter: string | null; actorFilter: StaffUser | null; level: Level | null; user: StaffUser | null; clan: ClanRef | null; role: Role | null };
  const t = F.entityTypeFilter || "", one = F.entityFilter, empty: V = { listFilter: null, actionTypeFilter: null, entityTypeFilter: null, actorFilter: null, level: null, user: null, clan: null, role: null };
  const start: V = { ...empty, listFilter: F.listFilter, actionTypeFilter: F.actionTypeFilter, entityTypeFilter: F.entityTypeFilter, actorFilter: F.actorFilter ? { name: F.actorFilter } : null, level: one && LEVELS.includes(t) ? levels.find((l) => l.name === one) || null : null, user: one && PEOPLE.includes(t) ? { name: one } : null, clan: one && t === "Clan" ? { id: one, tag: "", name: one } : null, role: one && t === "Role" ? ({ id: one, name: one } as Role) : null };
  const form = useStaffForm({ defaultValues: start, validators: { onChange: z.any() as never }, listeners: { onChange: ({ formApi }) => { const v = formApi.state.values, e = v.entityTypeFilter || ""; set({ listFilter: v.listFilter, actionTypeFilter: v.actionTypeFilter as Action | null, entityTypeFilter: v.entityTypeFilter, actorFilter: v.actorFilter?.name || null, entityFilter: (LEVELS.includes(e) ? v.level?.name : e === "Clan" ? v.clan?.name : e === "Role" ? v.role?.name : PEOPLE.includes(e) ? v.user?.name : null) || null }); }, onChangeDebounceMs: 500 } });
  const typed = ({ value }: { value: unknown }) => { form.setFieldValue("level", null); form.setFieldValue("user", null); form.setFieldValue("clan", null); form.setFieldValue("role", null); if (GLOBAL.includes(String(value))) form.setFieldValue("listFilter", null); };
  return (
    <FilterBar onReset={() => { reset(); form.reset(empty); }}>
      <form.AppField name="listFilter">{(x) => <x.ListField label="List" placeholder="Both" allowNull />}</form.AppField>
      <form.AppField name="actionTypeFilter">{(x) => <x.DropdownField label="Action" placeholder="All" allowNull options={["Create", "Update", "Delete"]} />}</form.AppField>
      <form.AppField name="entityTypeFilter" listeners={{ onChange: typed }}>{(x) => <x.DropdownField label="Entity Type" placeholder="All" allowNull options={ENTITIES} />}</form.AppField>
      <form.AppField name="actorFilter">{(x) => <x.UserField label="Actor" placeholder="All" onlyVerified />}</form.AppField>
      <form.Subscribe selector={(s) => [s.values.entityTypeFilter, s.values.listFilter] as const}>{([e, l]) => {
        if (e && LEVELS.includes(e)) return <form.AppField name="level">{(x) => <x.LevelField label="Level" placeholder="All" levels={levels.filter((v) => !l || !!v.platformer === (l === "platformer"))} />}</form.AppField>;
        if (e && PEOPLE.includes(e)) return <form.AppField name="user">{(x) => <x.UserField label={e === "Record" || e === "Submission" ? "Submitter" : "User"} placeholder="All" />}</form.AppField>;
        if (e === "Clan") return <form.AppField name="clan">{(x) => <x.ClanField label="Clan" placeholder="All" />}</form.AppField>;
        if (e === "Role") return <form.AppField name="role">{(x) => <x.RoleField label="Role" />}</form.AppField>;
        return null;
      }}</form.Subscribe>
    </FilterBar>
  );
}
