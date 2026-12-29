import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { cn } from "../lib/cn";
import { oneOf, useUrl } from "../lib/url";
import { dayTime, myZone, useScope, useStaff, useStaffSave, zones, type StaffUser } from "../lib/staff";
import { Pager } from "../components/Picker";
import { Tabs } from "../components/aredl";
import { Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { ShiftTag, UserTags } from "../components/staff/chips";
import { FilterBar, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Load } from "../components/Load";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";
import { useAuth } from "../lib/auth";

// AREDL's Shifts page: the week's planning, and every shift with how many submissions were reviewed in it
export const Route = createFileRoute("/staff/shifts")({ component: Shifts });
type Shift = { id: string; user: StaffUser; start: number; end: number; done: number; goal: number; status: string };
type Weekly = { id: string; user: StaffUser; weekday: number; hour: number; zone: string; duration: number; target: number };
type Answer = { shifts: Shift[]; recurring: Weekly[] };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], STATES = ["Running", "Completed", "Expired", "Excused"];
const FULL = { showFullName: true };

function Shifts() {
  const { hasScope } = useScope(), all = hasScope("shift_manage"), own = hasScope("shift_create_own"), [tab, setTab] = useUrl<"planning" | "all">("tab", "planning", oneOf("planning", "all")), [planning, setPlanning] = useState(false), [starting, setStarting] = useState(false);
  const q = useStaff<Answer>("adGetShifts"), start = <Button onClick={() => setStarting(true)} className="w-fit sm:hidden"><Plus className="mr-2" />Start shift</Button>;
  return (
    <>
      <main className="h-full flex justify-center">
        <div className="w-full h-full bg-background-dark rounded-2xl py-4">
          <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
            <div className="flex flex-col gap-4">
              <h1 className="text-secondary-foreground">Shifts</h1>
              <Tabs tabs={[{ value: "planning", label: "planning" }, { value: "all", label: all ? "All Shifts" : "My Previous Shifts" }]} value={tab} onChange={setTab}>
                <div>
                  {(own || all) && <Button onClick={() => setPlanning(true)} className="w-fit"><Plus className="mr-2" />Add planned shift</Button>}
                  {q.isPending ? <div className="p-12"><Load /></div> : <Planning rows={q.data?.recurring || []} />}
                </div>
                <div className="flex flex-col gap-4"><div className="flex-row gap-1">{start}</div><Table rows={q.data?.shifts || []} loading={q.isPending} onStart={() => setStarting(true)} /></div>
              </Tabs>
            </div>
          </ScrollArea>
        </div>
      </main>
      <WeeklySheet open={planning} onOpenChange={setPlanning} />
      <StartSheet open={starting} onOpenChange={setStarting} />
    </>
  );
}

type Block = Weekly & { from: number; to: number; span: number; lane: number; label: boolean };
/** one person's week in hours from Monday 0h in your own time; a shift that runs into the next week is cut in two, overlapping ones go under each other */
function layout(list: Weekly[]): { blocks: Block[]; lanes: number } {
  const off = (zone: string) => (zones().find((x) => x.name === zone)?.offset ?? 0) / 60, here = off(myZone()), parts: Block[] = [];
  for (const w of list) {
    const from = (((w.weekday * 24 + w.hour - off(w.zone) + here) % 168) + 168) % 168, to = from + w.duration, one = { ...w, lane: 0, label: true };
    if (to <= 168) parts.push({ ...one, from, to, span: w.duration }); else { const a = 168 - from, b = w.duration - a; parts.push({ ...one, from, to: 168, span: a, label: a >= b }, { ...one, from: 0, to: b, span: b, label: b > a }); }
  }
  parts.sort((a, b) => a.from - b.from); const ends: number[] = [];
  for (const p of parts) { let l = ends.findIndex((e) => p.from >= e); if (l < 0) l = ends.push(0) - 1; ends[l] = p.to; p.lane = l; }
  return { blocks: parts, lanes: Math.max(1, ends.length) };
}
const line = (i: number) => (i % 4 === 0 ? "border-l-2 border-gray-400" : "border-l border-gray-600");
function Planning({ rows }: { rows: Weekly[] }) {
  const { hasScope } = useScope(), A = useAuth(), [edit, setEdit] = useState<Weekly | null>(null), [open, setOpen] = useState(false);
  const people = useMemo(() => [...new Map(rows.map((r) => [r.user.uid || r.user.name, r.user])).entries()].sort((a, b) => a[1].name.localeCompare(b[1].name)), [rows]);
  return (
    <div className="-mx-4 p-4 overflow-x-auto relative">
      <div className="min-w-300">
        <div className="grid grid-cols-[10rem_repeat(7,1fr)] text-center font-semibold"><div />{DAYS.map((d) => <div key={d} className="border-l-2 border-gray-400">{d}</div>)}</div>
        <div className="grid grid-cols-[10rem_repeat(28,1fr)] text-xs text-gray-400"><div />{Array.from({ length: 28 }, (_, i) => <div key={i} className={cn("flex pl-1 h-6", line(i))}>{(i * 6) % 24}h</div>)}</div>
        {people.map(([key, u]) => {
          const { blocks, lanes } = layout(rows.filter((r) => (r.user.uid || r.user.name) === key));
          return (
            <div key={key} className="grid grid-cols-[10rem_1fr]">
              <div className="pr-2 text-right my-auto font-medium truncate">{u.name}</div>
              <div className="grid grid-cols-168 relative overflow-visible rounded" style={{ gridTemplateRows: "repeat(" + lanes + ", auto)", gridAutoFlow: "row dense" }}>
                <div className="absolute -z-1 inset-0 grid grid-cols-28 pointer-events-none">{Array.from({ length: 28 }, (_, i) => <div key={i} className={cn("h-full", line(i))} />)}</div>
                {blocks.map((b) => (
                  <Button key={b.id + b.from} className="my-1 px-2 py-2 text-sm whitespace-nowrap min-h-11" style={{ gridColumnStart: Math.floor(b.from) + 1, gridColumnEnd: "span " + Math.max(1, Math.round(b.span)), gridRowStart: b.lane + 1 }} title={b.user.name + ": " + DAYS[b.weekday] + " " + b.hour + "h (" + b.zone + "), " + b.duration + "h"}
                    onClick={() => { setEdit(rows.find((r) => r.id === b.id)!); setOpen(true); }}>{b.label ? (b.target ? b.target + " subm. " : "") + "(" + b.duration + "h)" : ""}</Button>
                ))}
              </div>
            </div>
          );
        })}
        {!people.length && <p className="my-6 italic opacity-50 text-center">No shifts are planned yet</p>}
      </div>
      {edit && (hasScope("shift_manage") || edit.user.uid === A.user?.uid) && <WeeklySheet key={edit.id} open={open} onOpenChange={setOpen} shift={edit} />}
    </div>
  );
}

/** "Add planned shift" and "Edit recurring shift" */
function WeeklySheet({ open, onOpenChange, shift: s }: SheetState & { shift?: Weekly }) {
  const { hasScope } = useScope(), all = hasScope("shift_manage"), A = useAuth(), word = s ? "Updat" : "Creat", done = () => { onOpenChange(false); if (!s) form.reset(); }, [asking, setAsking] = useState(false);
  const save = useStaffSave<Record<string, unknown>>("adRecurSave", { loading: word + "ing recurring shift...", error: "Failed to " + word.toLowerCase() + "e recurring shift: ", success: "Recurring shift " + word.toLowerCase() + "ed successfully" }, done), del = useStaffSave<{ id: string }>("adRecurDel", { loading: "Deleting recurring shift...", error: "Failed to delete recurring shift: ", success: "Recurring shift deleted successfully" }, done), busy = save.isPending || del.isPending;
  const form = useStaffForm({
    formId: "recurring-shift-staff" + (s?.id || ""),
    defaultValues: { user: (s?.user || null) as StaffUser | null, weekday: (s ? DAYS[s.weekday] : null) as string | null, start_hour: (s ? s.hour : 0) as number | null, timezone: (s ? s.zone : myZone()) as string | null, duration: (s ? s.duration : 0) as number | null, target_count: (s ? s.target : 15) as number | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ user: all ? z.custom((u) => !!u, "No user selected.") : z.any(), weekday: z.string({ error: "No weekday selected." }), start_hour: z.number({ error: "No start hour selected." }).min(0).max(23, "The start hour has to be between 0 and 23."), timezone: z.string({ error: "No timezone selected." }), duration: z.number({ error: "No duration selected." }).min(1, "No duration selected.").max(168), target_count: z.number({ error: "No target count selected." }).min(1, "No target count selected.") }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(s ? { id: s.id } : {}), user: v.user?.name || A.profile?.username, weekday: DAYS.indexOf(v.weekday!), hour: v.start_hour, zone: v.timezone, duration: v.duration, target: v.target_count }).catch(() => {}),
  });
  const zone = <form.AppField name="timezone">{(x) => <x.TimezoneField label="Timezone" required />}</form.AppField>;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={s ? "Edit recurring shift" : "New recurring shift"} sub={s ? "Update recurring shift schedule." : "Schedule a new recurring shift" + (all ? " for a reviewer" : "") + "."}>
      <FieldsDisabledProvider value={busy}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            {all && <form.AppField name="user">{(x) => <x.UserField label="User" required placeholder="Select a user" onlyVerified tagOptions={FULL} />}</form.AppField>}
            {!s && zone}
            <form.AppField name="weekday">{(x) => <x.DropdownField options={DAYS} label="Day of the week" labelNotes="The day (in the timezone below) this shift should start on" required placeholder="Select a day" />}</form.AppField>
            <form.AppField name="start_hour">{(x) => <x.NumberField label="Start hour" labelNotes="The hour (in the timezone below) this shift should start at on the selected day" required placeholder="Start hour (0-23)" />}</form.AppField>
            {s && zone}
            <form.AppField name="duration">{(x) => <x.NumberField label="Duration" labelNotes="The duration (in hours) this shift should last for" required placeholder="Duration (0-168)" />}</form.AppField>
            <form.AppField name="target_count">{(x) => <x.NumberField label="Target count" labelNotes="The number of submissions that should be reviewed during this shift" required placeholder="Target count" />}</form.AppField>
          </SheetFields>
          <SheetFooter>
            <div className="flex gap-2 w-full justify-center">
              <form.AppForm><form.SubscribeButton label={s ? "Edit recurring shift" : "Create recurring shift"} classname={s ? "w-2/3" : "w-11/12"} /></form.AppForm>
              {s && <Button disabled={busy} variant="destructive" className="w-1/3" type="button" onClick={() => setAsking(true)}><Trash className="size-8" /> Delete</Button>}
            </div>
          </SheetFooter>
        </form>
        {asking && s && <Confirm destructive title="Delete Recurring Shift" text="Are you sure you want to delete this recurring shift? This action cannot be undone." onClose={() => setAsking(false)} onConfirm={() => del.mutate({ id: s.id })} />}
      </FieldsDisabledProvider>
    </Sheet>
  );
}

const DEF: { user: string | null; status: string | null } = { user: null, status: null };
function Table({ rows, loading, onStart }: { rows: Shift[]; loading: boolean; onStart: () => void }) {
  const { hasScope } = useScope(), all = hasScope("shift_manage"), f = useFilters("shifts-filters", DEF), F = f.filters, [edit, setEdit] = useState<Shift | null>(null), [open, setOpen] = useState(false), [gone, setGone] = useState<Shift | null>(null);
  const found = rows.filter((s) => (!F.user || s.user?.name.toLowerCase() === F.user.toLowerCase()) && (!F.status || s.status === F.status)), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const del = useStaffSave<{ id: string }>("adShiftDel", { loading: "Deleting shift...", error: "Failed to delete shift: ", success: "Shift deleted successfully" });
  const form = useStaffForm({ defaultValues: { user: F.user ? { name: F.user } as StaffUser : null, status: F.status }, listeners: { onChange: ({ formApi }) => { const v = formApi.state.values; f.set({ user: v.user?.name ?? null, status: v.status }); }, onChangeDebounceMs: 500 } });
  const buttons = (s: Shift) => all && (
    <div className="flex items-center gap-1">
      <RowButton tip="Edit shift" icon={Pencil} disabled={del.isPending} onClick={() => { setEdit(s); setOpen(true); }} />
      <RowButton tip="Delete shift" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(s)} />
    </div>
  );
  return (
    <div>
      {all && <FilterBar onReset={() => { f.reset(); form.reset({ user: null, status: null }); }}>
        <form.AppField name="user">{(x) => <x.UserField label="User" placeholder="All" onlyVerified tagOptions={FULL} />}</form.AppField>
        <form.AppField name="status">{(x) => <x.DropdownField label="Status" placeholder="All" allowNull options={STATES} />}</form.AppField>
      </FilterBar>}
      <div className="flex justify-between items-center py-2">{pager}<Button disabled={del.isPending} onClick={onStart} className="w-fit hidden sm:flex my-2.5"><Plus className="mr-2" />Start shift</Button></div>
      <DataTable isLoading={loading} rows={p.rows} id={(s) => s.id} noHeadOnMobile
        columns={[
          { head: "Status", cell: (s) => <ShiftTag item={s.status} /> },
          { head: "Progress", cell: (s) => s.done + " / " + (s.goal || "-") },
          { head: "User", cell: (s) => <UserTags highContrast item={s.user} /> },
          { head: "Time", cell: (s) => <div><p>{dayTime(s.start)} - {dayTime(s.end)}</p></div> },
          { head: "", cell: buttons },
        ]}
        mobileRow={(s) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between"><ShiftTag item={s.status} />{buttons(s)}</div>
            <div className="flex justify-between"><div className="text-xs">User: <UserTags highContrast item={s.user} /></div><p className="text-secondary-light text-xs">Start: {dayTime(s.start)}</p></div>
            <div className="flex justify-between"><p>{s.done}/{s.goal || "-"}</p><p className="text-secondary-light text-xs">End: {dayTime(s.end)}</p></div>
          </div>
        )} />
      <div className="py-2">{pager}</div>
      {edit && <ShiftSheet key={edit.id} shift={edit} open={open} onOpenChange={setOpen} />}
      {gone && <Confirm destructive title="Delete Shift" text="Are you sure you want to delete this shift? This action cannot be undone." onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: gone.id })} />}
    </div>
  );
}
function ShiftSheet({ open, onOpenChange, shift: s }: SheetState & { shift: Shift }) {
  const save = useStaffSave<Record<string, unknown>>("adShiftSave", { loading: "Updating shift...", error: "Failed to update shift: ", success: "Shift updated successfully" }, () => onOpenChange(false));
  const form = useStaffForm({
    formId: "edit-shift-staff" + s.id, defaultValues: { user: s.user as StaffUser | null, status: s.status as string | null, completed_count: s.done as number | null },
    validators: { onChange: z.object({ user: z.custom((u) => !!u, "No user selected."), status: z.string({ error: "No status selected." }), completed_count: z.number({ error: "No completed count selected." }).min(0) }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ id: s.id, user: v.user!.name, status: v.status, completed: v.completed_count }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Edit shift" sub="Update an existing shift.">
      <FieldsDisabledProvider value={save.isPending}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="user">{(x) => <x.UserField label="User" required placeholder="Select a user" onlyVerified tagOptions={FULL} />}</form.AppField>
            <form.AppField name="status">{(x) => <x.DropdownField options={STATES} label="Status" required placeholder="Select a status" />}</form.AppField>
            <form.AppField name="completed_count">{(x) => <x.NumberField label="Completed count" required placeholder="Completed count" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Edit shift" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
function StartSheet({ open, onOpenChange }: SheetState) {
  const { hasScope } = useScope(), all = hasScope("shift_manage"), A = useAuth(), me = A.profile ? { name: A.profile.username } as StaffUser : null;
  const save = useStaffSave<Record<string, unknown>>("adShiftStart", { loading: "Creating shift...", error: "Failed to create shift: ", success: "Shift created successfully" }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({
    formId: "new-shift-staff", defaultValues: { user: me, length: null as number | null, target_count: null as number | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ user: z.any(), length: z.number({ error: "No length selected." }).min(0.1, "No length selected.").max(23, "A shift is at most 23 hours."), target_count: z.number({ error: "No target count selected." }).min(1, "No target count selected.") }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(all && v.user ? { user: v.user.name } : {}), length: v.length, target: v.target_count }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Start shift" sub="Start a new shift now.">
      <FieldsDisabledProvider value={save.isPending}>
        <form id="new-shift-staff" onSubmit={submits(form)}>
          <SheetFields>
            {all && <form.AppField name="user">{(x) => <x.UserField label="User" required placeholder="Select a user" onlyVerified tagOptions={FULL} />}</form.AppField>}
            <form.AppField name="length">{(x) => <x.NumberField label="Length" labelNotes="The amount of hours this shift should last. Will round up to the next hour." required placeholder="Length (0-23)" />}</form.AppField>
            <form.AppField name="target_count">{(x) => <x.NumberField label="Target count" labelNotes="The number of submissions that should be reviewed during this shift" required placeholder="Target count" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Start shift" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
