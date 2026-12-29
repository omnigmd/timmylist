import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash } from "lucide-react";
import { z } from "zod";
import { useList, type Mode } from "../lib/url";
import { MOD_MENUS, SUB_STATUSES, day, useLevels, useScope, useStaff, useStaffSave, type StaffLevel, type StaffUser, type SubStatus } from "../lib/staff";
import type { Level } from "../lib/api";
import { Pager } from "../components/Picker";
import { Box, Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { LevelTags, StatusTag, UserTags } from "../components/staff/chips";
import { CopyLinkButton, FilterBar, NewTabButton, RowButton, fmtTime, listParam, listQuery, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { DataTable } from "../components/ui/table";

// AREDL's list of submissions: filters, "Create submission", and every submission with who reviews it
export const Route = createFileRoute("/staff/submissions/")({ component: Submissions });

export type SubRow = { id: string; uid: string; created: number; updated: number; status: SubStatus; level: StaffLevel; user: StaffUser; reviewer: StaffUser | null; mobile: boolean; ct: number; video: string; raw: boolean; priority: boolean; notes: string };
type Filters = { level: number | null; submitter: string | null; reviewer: string | null; status: SubStatus | null; mobile: boolean | null; priority: boolean | null; notes: string | null; sort: string; reverseSort: boolean };
const DEF: Filters = { level: null, submitter: null, reviewer: null, status: null, mobile: null, priority: null, notes: null, sort: "UpdatedAt", reverseSort: false };
const PER_PAGE = 20;

function Submissions() {
  const [list] = useList(), { hasScope } = useScope(), q = useStaff<{ rows: SubRow[] }>("adGetSubs"), f = useFilters("submissions-filters", DEF);
  const levels = useLevels(list), all = useMemo(() => (q.data?.rows || []).filter((r) => !!r.level.platformer === (list === "platformer")), [q.data, list]), F = f.filters;
  const found = useMemo(() => {
    const at = (r: SubRow) => (F.sort === "CreatedAt" ? r.created : F.sort === "CompletionTime" ? r.ct || 9e15 : r.updated), up = F.sort === "CompletionTime" ? !F.reverseSort : F.reverseSort;
    return all.filter((r) => (F.level == null || r.level.id === Number(F.level)) && (!F.submitter || r.user?.name.toLowerCase() === F.submitter.toLowerCase()) && (!F.reviewer || r.reviewer?.name.toLowerCase() === F.reviewer.toLowerCase()) && (!F.status || r.status === F.status)
      && (F.mobile == null || r.mobile === F.mobile) && (F.priority == null || r.priority === F.priority) && (!F.notes || r.notes.toLowerCase().includes(String(F.notes).toLowerCase()))).sort((a, b) => (at(a) - at(b)) * (up ? 1 : -1));
  }, [all, JSON.stringify(F)]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = paged(found, f.page, PER_PAGE), [creating, setCreating] = useState(false), [gone, setGone] = useState<SubRow | null>(null);
  const del = useStaffSave<{ id: string; uid: string }>("adSubDel", { loading: "Deleting submission...", success: "Submission deleted successfully!", error: "Failed to delete submission: " });
  if (!hasScope("submission_edit_non_self_claimed")) return null; // AREDL: a reviewer without it only sees what they claim
  const label = (r: SubRow) => (r.level.position ? "#" + r.level.position + " " : "") + r.level.name + " - " + r.user?.name, path = (r: SubRow) => "/staff/submissions/" + r.id + listQuery(list), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  return (
    <div>
      <SubmissionFilters key={list} f={f} list={list} levels={levels} />
      <div className="flex gap-2 flex-col lg:flex-row lg:gap-0 lg:justify-between py-2">
        <Button disabled={del.isPending} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create submission</Button>
        {pager}
      </div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(r) => r.id} noHeadOnMobile link={(r) => ({ to: "/staff/submissions/$id", params: { id: r.id }, search: listParam(list) })}
        columns={[
          { head: "Created on", cell: (r) => day(r.created) },
          { head: "Last updated", cell: (r) => day(r.updated) },
          { head: "Status", cell: (r) => <StatusTag item={r.status} /> },
          { head: "Level", cell: (r) => <LevelTags showPosition highContrast items={[r.level]} /> },
          { head: "Submitter", cell: (r) => <UserTags showFullName highContrast items={r.user ? [r.user] : []} /> },
          { head: "Reviewer", cell: (r) => <UserTags highContrast items={r.reviewer ? [r.reviewer] : []} /> },
          { head: list === "platformer" ? "Completion Time" : "", cell: (r) => (r.ct ? <span>{fmtTime(r.ct)}</span> : null) },
          { head: "Mobile", cell: (r) => <Box disabled={del.isPending} on={r.mobile} label="Mobile" /> },
          { head: "", cell: (r) => (
            <div className="flex items-center gap-1">
              <CopyLinkButton label={label(r)} path={path(r)} done="Submission link copied to clipboard!" />
              <NewTabButton to={{ to: "/staff/submissions/$id", params: { id: r.id }, search: listParam(list) }} />
              <RowButton tip="Delete submission" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(r)} />
            </div>
          ) },
        ]}
        mobileRow={(r) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between">
              <h3><StatusTag item={r.status} /> <span className="ml-1 text-secondary-light">{r.level.position ? "#" + r.level.position : ""}</span> {r.level.name}</h3>
              <CopyLinkButton label={label(r)} path={path(r)} done="Submission link copied to clipboard!" />
            </div>
            <p className="text-xs">Device: {r.mobile ? "Mobile" : "PC"}</p>
            {!!r.ct && <p className="text-xs">Completion Time: <span>{fmtTime(r.ct)}</span></p>}
            <div className="flex items-center gap-2">
              <div className="flex flex-col"><p className="text-xs">Submitted by:</p><UserTags highContrast showFullName item={r.user} /></div>
              {r.reviewer && <div className="flex flex-col"><p className="text-xs">Reviewer:</p><UserTags highContrast item={r.reviewer} /></div>}
            </div>
            <div className="flex flex-col"><a href={r.video} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 underline">Link to the completion</a></div>
            <p className="text-right text-secondary-light text-xs">Created on {day(r.created)}</p>
            <p className="text-right text-secondary-light text-xs">Last updated on {day(r.updated)}</p>
          </div>
        )} />
      <div className="py-2">{pager}</div>
      {gone && <Confirm title="Delete submission" text={"Are you sure you want to delete the submission for " + gone.level.name + " from " + gone.user?.name + "? This action cannot be undone."} onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: gone.id, uid: gone.uid })} />}
      <NewSubmission open={creating} onOpenChange={setCreating} list={list} levels={levels} />
    </div>
  );
}

const pickLevel = (levels: Level[], id: number | null) => levels.find((l) => Number(l.id) === Number(id)) ?? null;
function SubmissionFilters({ f, list, levels }: { f: ReturnType<typeof useFilters<Filters>>; list: Mode; levels: Level[] }) {
  const F = f.filters;
  const form = useStaffForm({
    defaultValues: { ...F, level: pickLevel(levels, F.level), submitter: F.submitter ? { name: F.submitter } as StaffUser : null, reviewer: F.reviewer ? { name: F.reviewer } as StaffUser : null },
    listeners: { onChange: ({ formApi }) => { const v = formApi.state.values; f.set({ ...v, level: v.level ? Number(v.level.id) : null, submitter: v.submitter?.name ?? null, reviewer: v.reviewer?.name ?? null }); }, onChangeDebounceMs: 500 },
  });
  const times = list === "platformer" ? [["CompletionTime"], ["Completion time"]] : [[], []];
  return (
    <FilterBar onReset={() => { f.reset(); form.reset({ ...DEF, level: null, submitter: null, reviewer: null }); }} sort={<>
      <form.AppField name="sort">{(x) => <x.DropdownField label="Sort by" placeholder="Select sort" options={["CreatedAt", "UpdatedAt", ...times[0]]} optionsDisplay={["Creation date", "Update date", ...times[1]]} />}</form.AppField>
      <form.Subscribe selector={(s) => s.values.sort}>{(sort) => <form.AppField name="reverseSort">{(x) => <x.DropdownBooleanField label="Sort order" optionEnabled={sort === "CompletionTime" ? "Slowest first" : "Oldest first"} optionDisabled={sort === "CompletionTime" ? "Fastest first" : "Newest first"} placeholder="Sort order" />}</form.AppField>}</form.Subscribe>
    </>}>
      <form.AppField name="level">{(x) => <x.LevelField label="Level" levels={levels} placeholder="All" />}</form.AppField>
      <form.AppField name="submitter">{(x) => <x.UserField label="Submitter" placeholder="All" tagOptions={{ showFullName: true }} />}</form.AppField>
      <form.AppField name="reviewer">{(x) => <x.UserField label="Reviewer" placeholder="All" tagOptions={{ showFullName: true }} />}</form.AppField>
      <form.AppField name="status">{(x) => <x.DropdownField label="Status" placeholder="All" allowNull options={[...SUB_STATUSES]} />}</form.AppField>
      <form.AppField name="mobile">{(x) => <x.DropdownBooleanField label="Mobile" optionEnabled="Only Mobile" optionDisabled="Only PC" placeholder="All" allowNull />}</form.AppField>
      <form.AppField name="priority">{(x) => <x.DropdownBooleanField label="Priority" optionEnabled="Only priority submissions" optionDisabled="Only regular submissions" placeholder="All" allowNull />}</form.AppField>
      <form.AppField name="notes">{(x) => <x.TextField label="Notes" placeholder="Filter by notes" />}</form.AppField>
    </FilterBar>
  );
}

/** AREDL's checks for a submission made or edited by the staff */
export const needsRaw = (l: Pick<Level, "position" | "requires_raw_footage"> | null | undefined, list: Mode) => list === "platformer" || (l?.position != null ? l.position <= 400 : !!l?.requires_raw_footage);
export const subSchema = (list: Mode) => z.object({
  level: z.custom<Level | null>((l) => !!l, "No level selected."),
  submitted_by: z.custom<StaffUser | null>((u) => !!u, "No submitter selected."),
  video_url: z.string({ error: "No completion video URL provided." }).pipe(z.url()),
  mobile: z.boolean({ error: "No device selected." }),
  mod_menu: z.string({ error: "No valid mod menu selected." }),
  completion_time: list === "platformer" ? z.number({ error: "Completion time is required for platformer submissions." }).min(1, "Completion time is required for platformer submissions.") : z.any(),
  custom_copy_id: z.number().nullable(), raw_url: z.url().nullable(), status: z.string(), reviewer_notes: z.string().nullable(), locked: z.boolean(),
});
function NewSubmission({ open, onOpenChange, list, levels }: SheetState & { list: Mode; levels: Level[] }) {
  const add = useStaffSave<Record<string, unknown>>("adSubAdd", { loading: "Creating submission...", success: "Submission created successfully!", error: "Failed to create submission: " }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({
    formId: "new-submission-staff",
    defaultValues: { submitted_by: null as StaffUser | null, level: null as Level | null, video_url: null as string | null, mobile: null as boolean | null, mod_menu: null as string | null, completion_time: null as number | null, custom_copy_id: null as number | null, raw_url: null as string | null, status: "Pending" as SubStatus | null, reviewer_notes: null as string | null, locked: null as boolean | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: subSchema(list) as never },
    onSubmit: ({ value: v }) => add.mutateAsync({ user: v.submitted_by!.name, lvl: v.level!.id, video: v.video_url, mobile: v.mobile, mod: v.mod_menu, ct: v.completion_time, cid: v.custom_copy_id, raw: v.raw_url, status: v.status, reviewer_notes: v.reviewer_notes, locked: v.locked }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New submission" sub={'Manually add a new submission to the list. Note that in most cases, you should use the "New record" option instead.'}>
      <FieldsDisabledProvider value={add.isPending}>
        <form id="new-submission" onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="submitted_by">{(x) => <x.UserField label="Submitter" required placeholder="Select a user" tagOptions={{ showFullName: true }} />}</form.AppField>
            <form.AppField name="level">{(x) => <x.LevelField label="Level" required levels={levels} placeholder="Select a level" />}</form.AppField>
            <form.AppField name="video_url">{(x) => <x.URLField label="Completion Link" required placeholder="Video link to the completion" />}</form.AppField>
            <form.AppField name="mobile">{(x) => <x.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" required placeholder="Device used" />}</form.AppField>
            <form.AppField name="mod_menu">{(x) => <x.DropdownField options={MOD_MENUS} label="Mod Menu" required placeholder="Mod menu used" />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time">{(x) => <x.CompletionTimeField label="Completion Time" required />}</form.AppField>}
            <form.AppField name="custom_copy_id">{(x) => <x.NumberField label="Custom ID" placeholder="ID of the level copy" />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.level}>{(l) => <form.AppField name="raw_url">{(x) => <x.URLField showErrorsEvenIfUntouched label="Raw Footage" placeholder="Raw footage link" required={!!l && needsRaw(l, list)} />}</form.AppField>}</form.Subscribe>
            <form.AppField name="status">{(x) => <x.SubmissionStatusField label="Status" placeholder="Select status" />}</form.AppField>
            <form.AppField name="reviewer_notes">{(x) => <x.TextField label="Reviewer Notes" placeholder="Reviewer Notes" />}</form.AppField>
            <form.AppField name="locked">{(x) => <x.CheckboxField label="Lock submission" switchLabel="Prevents the user from being able to edit this submission" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Create submission" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
