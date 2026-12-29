import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ListPlus, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { useList, type Mode } from "../lib/url";
import { day, useLevels, useStaff, useStaffSave, type StaffLevel, type StaffUser } from "../lib/staff";
import type { Level } from "../lib/api";
import { Pager } from "../components/Picker";
import { Box, Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { LevelTags, UserTags } from "../components/staff/chips";
import { CopyLinkButton, FilterBar, NewTabButton, RowButton, fmtTime, listParam, listQuery, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { DataTable } from "../components/ui/table";
import { toast } from "../components/Toaster";

// AREDL's list of records: filters, "Create record", and every record with its date, device and verification mark
export const Route = createFileRoute("/staff/records/")({ component: Records });

export type RecRow = { id: string; level: StaffLevel; user: StaffUser; created: number; updated: number; achieved: number; mobile: boolean; ct: number; /** "Completion Time Verified" */ ct_verified: boolean; video: string; hidden: boolean; verification: boolean };
type Filters = { level: number | null; submitter: string | null; mobile: boolean | null; verification: boolean | null; sort: string; reverseSort: boolean };
const DEF: Filters = { level: null, submitter: null, mobile: null, verification: null, sort: "UpdatedAt", reverseSort: false };
const PER_PAGE = 20;

function Records() {
  const [list] = useList(), q = useStaff<{ rows: RecRow[] }>("adGetRecs"), f = useFilters("records-filters", DEF), F = f.filters, levels = useLevels(list);
  const all = useMemo(() => (q.data?.rows || []).filter((r) => !!r.level.platformer === (list === "platformer")), [q.data, list]);
  const found = useMemo(() => {
    const at = (r: RecRow) => (F.sort === "CreatedAt" ? r.created : F.sort === "AchievedAt" ? r.achieved : F.sort === "CompletionTime" ? r.ct || 9e15 : r.updated), up = F.sort === "CompletionTime" ? !F.reverseSort : F.reverseSort;
    return all.filter((r) => (F.level == null || r.level.id === Number(F.level)) && (!F.submitter || r.user.name.toLowerCase() === F.submitter.toLowerCase()) && (F.mobile == null || r.mobile === F.mobile) && (F.verification == null || r.verification === F.verification)).sort((a, b) => (F.sort === "CompletionTime" ? Number(b.ct_verified) - Number(a.ct_verified) : 0) || (at(a) - at(b)) * (up ? 1 : -1)); // AREDL: verified times first, both ways
  }, [all, JSON.stringify(F)]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = paged(found, f.page, PER_PAGE), [creating, setCreating] = useState(false), [many, setMany] = useState(false), [gone, setGone] = useState<RecRow | null>(null);
  const del = useStaffSave<{ id: string }>("adRecDel", { loading: "Deleting record...", success: "Record deleted successfully!", error: "Failed to delete record: " });
  const label = (r: RecRow) => (r.level.position ? "#" + r.level.position + " " : "") + r.level.name + " - " + r.user.name, path = (r: RecRow) => "/staff/records/" + encodeURIComponent(r.id) + listQuery(list), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  return (
    <div>
      <RecordFilters key={list} f={f} list={list} levels={levels} />
      <div className="flex flex-col lg:flex-row gap-2 lg:gap-0 justify-between py-2">
        <div className="flex flex-wrap gap-2">
          <Button disabled={del.isPending} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create record</Button>
          <Button variant="secondary" disabled={del.isPending} onClick={() => setMany(true)}><ListPlus className="w-4 h-4 mr-2" /> Add many</Button>
        </div>
        {pager}
      </div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(r) => r.id} noHeadOnMobile link={(r) => ({ to: "/staff/records/$id", params: { id: r.id }, search: listParam(list) })}
        columns={[
          { head: "Last updated", cell: (r) => day(r.updated) },
          { head: "Achieved on", cell: (r) => day(r.achieved) },
          { head: "Level", cell: (r) => <LevelTags showPosition highContrast items={[r.level]} /> },
          { head: "Submitter", cell: (r) => <UserTags highContrast showFullName items={[r.user]} /> },
          { head: list === "platformer" ? "Completion Time" : "", cell: (r) => (r.ct ? <span>{fmtTime(r.ct)}</span> : null) },
          { head: "Mobile", cell: (r) => <Box disabled={del.isPending} on={r.mobile} label="Mobile" /> },
          { head: "Verification", cell: (r) => <Box disabled={del.isPending} on={r.verification} label="Verification" /> },
          { head: "", cell: (r) => (
            <div className="flex items-center gap-1">
              <CopyLinkButton label={label(r)} path={path(r)} done="Record link copied to clipboard!" />
              <NewTabButton to={{ to: "/staff/records/$id", params: { id: r.id }, search: listParam(list) }} />
              <RowButton tip="Delete record" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(r)} />
            </div>
          ) },
        ]}
        mobileRow={(r) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between">
              <h3><span className="ml-1 text-secondary-light">{r.level.position ? "#" + r.level.position : ""}</span> {r.level.name}</h3>
              <CopyLinkButton label={label(r)} path={path(r)} done="Record link copied to clipboard!" />
            </div>
            {r.verification && <p className="text-xs text-primary font-bold">VERIFICATION</p>}
            <p className="text-xs">Device: {r.mobile ? "Mobile" : "PC"}</p>
            <p className="text-xs">Achieved on: {day(r.achieved)}</p>
            {!!r.ct && <p className="text-xs">Completion Time: <span>{fmtTime(r.ct)}</span></p>}
            <div className="flex items-center gap-2"><div className="flex flex-col"><p className="text-xs">Submitted by:</p><UserTags highContrast showFullName item={r.user} /></div></div>
            {r.video && <div className="flex flex-col"><a href={r.video} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 underline">Link to the completion</a></div>}
            <p className="text-right text-secondary-light text-xs">Created on {day(r.created)}</p>
            <p className="text-right text-secondary-light text-xs">Last updated on {day(r.updated)}</p>
          </div>
        )} />
      <div className="py-2">{pager}</div>
      {gone && <Confirm title="Delete record" text={"Are you sure you want to delete the record for " + gone.level.name + " from " + gone.user.name + "? This will also set the corresponding submission to denied."} onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: gone.id })} />}
      <NewRecord open={creating} onOpenChange={setCreating} list={list} levels={levels} />
      <ManyRecords open={many} onOpenChange={setMany} levels={levels} />
    </div>
  );
}

function RecordFilters({ f, list, levels }: { f: ReturnType<typeof useFilters<Filters>>; list: Mode; levels: Level[] }) {
  const F = f.filters;
  const form = useStaffForm({
    defaultValues: { ...F, level: levels.find((l) => Number(l.id) === Number(F.level)) ?? null, submitter: F.submitter ? { name: F.submitter } as StaffUser : null },
    listeners: { onChange: ({ formApi }) => { const v = formApi.state.values; f.set({ ...v, level: v.level ? Number(v.level.id) : null, submitter: v.submitter?.name ?? null }); }, onChangeDebounceMs: 500 },
  });
  const times = list === "platformer" ? [["CompletionTime"], ["Completion time"]] : [[], []];
  return (
    <FilterBar onReset={() => { f.reset(); form.reset({ ...DEF, level: null, submitter: null }); }} sort={<>
      <form.AppField name="sort">{(x) => <x.DropdownField label="Sort by" placeholder="Select sort" options={["CreatedAt", "UpdatedAt", "AchievedAt", ...times[0]]} optionsDisplay={["Creation date", "Update date", "Achievement date", ...times[1]]} />}</form.AppField>
      <form.Subscribe selector={(s) => s.values.sort}>{(sort) => <form.AppField name="reverseSort">{(x) => <x.DropdownBooleanField label="Sort order" optionEnabled={sort === "CompletionTime" ? "Slowest first" : "Oldest first"} optionDisabled={sort === "CompletionTime" ? "Fastest first" : "Newest first"} placeholder="Sort order" />}</form.AppField>}</form.Subscribe>
    </>}>
      <form.AppField name="level">{(x) => <x.LevelField label="Level" levels={levels} placeholder="All" />}</form.AppField>
      <form.AppField name="submitter">{(x) => <x.UserField label="Submitter" placeholder="All" tagOptions={{ showFullName: true }} />}</form.AppField>
      <form.AppField name="mobile">{(x) => <x.DropdownBooleanField label="Mobile" optionEnabled="Only Mobile" optionDisabled="Only PC" placeholder="All" allowNull />}</form.AppField>
      <form.AppField name="verification">{(x) => <x.DropdownBooleanField label="Verification" optionEnabled="Only Verification Records" optionDisabled="Only Regular Records" placeholder="All" allowNull />}</form.AppField>
    </FilterBar>
  );
}

/** the fields of the "New record" and "Edit record" sheets; the Timmylist also takes records without a video */
export const recSchema = (list: Mode, own: boolean) => z.object({
  submitted_by: own ? z.any() : z.custom<StaffUser | null>((u) => !!u, "No submitter selected."), level: own ? z.any() : z.custom<Level | null>((l) => !!l, "No level selected."),
  video_url: z.url().nullable(), mobile: z.boolean({ error: "No device selected." }),
  completion_time: list === "platformer" ? z.number({ error: "Completion time is required for platformer submissions." }).min(1, "Completion time is required for platformer submissions.") : z.any(),
  is_verification: z.boolean(), hide_video: z.boolean(), completion_time_verified: z.boolean(), achieved_at: z.number().nullable(),
});
function NewRecord({ open, onOpenChange, list, levels }: SheetState & { list: Mode; levels: Level[] }) {
  const add = useStaffSave<Record<string, unknown>>("adRecSave", { loading: "Creating record...", success: "Record created successfully!", error: "Failed to create record: " }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({
    formId: "new-record-staff",
    defaultValues: { submitted_by: null as StaffUser | null, level: null as Level | null, video_url: null as string | null, mobile: null as boolean | null, completion_time: null as number | null, is_verification: null as boolean | null, hide_video: null as boolean | null, completion_time_verified: true, achieved_at: null as number | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: recSchema(list, false) as never },
    onSubmit: ({ value: v }) => add.mutateAsync({ user: v.submitted_by!.name, lvl: v.level!.id, video: v.video_url || "", mobile: v.mobile, ct: v.completion_time, ...(v.is_verification ? { verification: true } : {}), hidden: v.hide_video, ...(list === "platformer" ? { ct_verified: v.completion_time_verified } : {}), achieved: v.achieved_at }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New record" sub="Manually add a record to the list, with the record specific fields if any.">
      <FieldsDisabledProvider value={add.isPending}>
        <form id="new-record-staff" onSubmit={submits(form)}>
          <h3 className="text-xl font-semibold ml-4 mt-4">Submission info</h3>
          <p className="ml-4">This will create a new accepted record for this submitter/level pair.</p>
          <SheetFields>
            <form.AppField name="submitted_by">{(x) => <x.UserField label="Submitter" required placeholder="Select a user" tagOptions={{ showFullName: true }} />}</form.AppField>
            <form.AppField name="level">{(x) => <x.LevelField label="Level" required levels={levels} placeholder="Select a level" />}</form.AppField>
            <form.AppField name="video_url">{(x) => <x.URLField label="Completion Link" placeholder="Video link to the completion" />}</form.AppField>
            <form.AppField name="mobile">{(x) => <x.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" required placeholder="Device used" />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time">{(x) => <x.CompletionTimeField label="Completion Time" required />}</form.AppField>}
          </SheetFields>
          <h3 className="text-xl font-semibold ml-4 mt-4">Record info</h3>
          <SheetFields>
            <form.AppField name="is_verification">{(x) => <x.CheckboxField label="Verification" switchLabel="Whether this submission should be considered the level's verification or not." />}</form.AppField>
            <form.AppField name="hide_video">{(x) => <x.CheckboxField label="Hide Video" switchLabel="Whether the video for this submission should be hidden on the public website or not." />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time_verified">{(x) => <x.CheckboxField label="Completion Time Verified" switchLabel="Whether the completion time of this record was checked. Without it, the record is listed below the verified ones on the level's page, and its time isn't shown there." />}</form.AppField>}
            <form.AppField name="achieved_at">{(x) => <x.DateTimeField label="Achieved date" labelNotes="When this record was achieved. Defaults to now. This is used for records ordering" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Create record" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}

/** many records at once, one per line: "omni, #3, https://youtu.be/..." */
function ManyRecords({ open, onOpenChange, levels }: SheetState & { levels: Level[] }) {
  const [bad, setBad] = useState<string[]>([]);
  const add = useStaffSave<Record<string, unknown>, { added: number; dup: number }>("adRecBulk", { loading: "Creating records...", success: (r) => r.added + (r.added === 1 ? " record" : " records") + " created" + (r.dup ? ", " + r.dup + " already there" : ""), error: "Failed to create records: " });
  const find = (t: string) => { const s = t.trim().toLowerCase(), m = /^#?(\d{1,3})$/.exec(s); return (m && levels.find((l) => l.position === Number(m[1]))) || levels.find((l) => l.name.toLowerCase() === s || String(l.id) === s) || ((l) => (l.length === 1 ? l[0] : undefined))(levels.filter((l) => l.name.toLowerCase().includes(s) && s)); };
  const form = useStaffForm({
    defaultValues: { lines: null as string | null },
    onSubmit: async ({ value }) => {
      const rows: { user: string; lvl: Level["id"]; video: string }[] = [], miss: string[] = [];
      for (const line of (value.lines || "").split("\n").map((x) => x.trim()).filter(Boolean)) { const p = line.split(/\t|\||,/).map((x) => x.trim()), l = find(p[1] || ""), v = p.slice(2).join(",").trim(); if (p[0] && l && (!v || /^https?:\/\//.test(v))) rows.push({ user: p[0], lvl: l.id, video: v }); else miss.push(line); }
      setBad(miss);
      if (!rows.length) { toast("None of the lines could be read", true); return; }
      const r = await add.mutateAsync({ rows }).catch(() => null);
      if (r) { form.setFieldValue("lines", miss.join("\n") || null); if (!miss.length) onOpenChange(false); }
    },
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add many records" sub="One record per line: player, level, video link. The level can be its name or its position like #4. The video is optional.">
      <FieldsDisabledProvider value={add.isPending}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="lines">{(x) => <x.TextAreaField wrapperClassname="w-full" classname="w-full max-w-full min-h-64" label="Records" required placeholder={"omni, #3, https://youtu.be/...\n0orange0, Timmy Space II"} />}</form.AppField>
            {bad.length > 0 && <p className="text-destructive-light">These lines couldn&apos;t be read, check the level&apos;s name and the link: {bad.join(" / ")}</p>}
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Create records" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
