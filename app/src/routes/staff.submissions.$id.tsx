import { lazy, Suspense, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ExternalLink, Info, LockKeyhole, Pencil, PencilRuler, TriangleAlert } from "lucide-react";
import { Tooltip } from "radix-ui";
import { z } from "zod";
import { cn } from "../lib/cn";
import { levelPrefix } from "../lib/api";
import { useList, type Mode } from "../lib/url";
import { useAuth } from "../lib/auth";
import { MOD_MENUS, day, dayTime, useLevels, useScope, useStaff, useStaffSave, type StaffLevel, type StaffUser, type SubStatus } from "../lib/staff";
import { DiscordIcon } from "../components/icons";
import { Load } from "../components/Load";
import { NotFoundInline } from "../components/NotFound";
import { Tabs } from "../components/aredl";
import { Dialog, Tip } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { CopyTag, StatusTag, UserTags } from "../components/staff/chips";
import { Notice, fmtTime, listParam } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { Separator } from "../components/ui/separator";
import { DataTable } from "../components/ui/table";
import { VideoPlayer } from "../components/VideoPlayer";
import { needsRaw } from "./staff.submissions.index";

const Tree = lazy(() => import("../components/staff/Tree"));
// AREDL's review screen: notices, the video, everything about the submission, the review form, the level's notes and updates, and the history
export const Route = createFileRoute("/staff/submissions/$id")({ component: Page });

type Details = { mobile: boolean; mod: string; cid: string; ct: number; video: string; raw: string };
type Sub = Details & { id: string; uid: string; created: number; status: SubStatus; decided: boolean; level: StaffLevel; user: StaffUser; user_notes: string; locked: boolean; reviewer_notes: string; private_notes: string; reviewer: StaffUser | null };
type Entry = Partial<Details> & { t: number; status: SubStatus; user_notes?: string; reviewer_notes?: string; private_notes?: string; reviewer?: StaffUser | null; locked?: boolean };
type Answer = { sub: Sub; history: Entry[]; records: number; existing: { id: string } | null; dupes: { id?: string; record?: string; level: StaffLevel; user: StaffUser; created: number }[]; queue: { position: number; priority: boolean } | null; notes: { id: string; k: string; x: string; at: number }[]; updates: { id: string; t: string; d: string; x: string }[]; own: boolean };

// Ready-made denial reasons. The one you pick goes in front of the public notes as "[Reason] note"; the player sees it as a red label
const REASONS: Record<string, string> = {
  "Missing raw footage": "Levels in the top 400 need raw footage. Add a link to it and submit again.",
  "No audible clicks": "The clicks can't be heard in the video.",
  "Incomplete completion": "The video has to show the whole run, from the start of the attempt to 100%.",
  "Missing end screen": "The video has to show the end screen with the attempt count.",
  "Disallowed hacks or mods": "Hacks such as noclip, speedhack, macros and bots are not allowed.",
  "Unapproved custom copy": "Records only count on the official copy of the level, or a copy approved by the list team.",
  "Video unavailable": "The video is private, deleted or the link does not work.",
  Other: "",
};
const splitNote = (n: string) => { const m = /^\[([^\]]{1,60})\]\s*([\s\S]*)$/.exec(n || ""); return m && REASONS[m[1]] !== undefined ? { reason: m[1], note: m[2] } : { reason: null, note: n || "" }; };
const joinNote = (reason: string | null, note: string | null) => (reason && reason !== "Other" ? "[" + reason + "] " + (note || "") : note || "").trim();
const LINK = "text-blue-500 underline break-all hover:text-blue-700";
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="flex flex-col"><h3 className="font-bold">{label}</h3>{children}</div>;
const Url = ({ url }: { url?: string }) => (url ? <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>{url}</a> : <>N/A</>);
export function DiscordLink({ id }: { id: string }) {
  return <Tip text={"Open discord profile (might not work depending on your OS or their privacy settings). Discord ID: " + id} side="top"><a href={"discord://-/users/" + id} aria-label="Open Discord profile"><DiscordIcon className="hover:text-secondary-light transition-colors" /></a></Tip>;
}

function Page() {
  const { id } = Route.useParams(), q = useStaff<Answer>("adGetSub", { id });
  if (q.isPending) return <div className="flex min-h-[60vh] items-center justify-center"><Load /></div>;
  if (!q.data) return <NotFoundInline text={(q.error as Error)?.message || "Not found"} />;
  return <Review key={id} data={q.data} />;
}

function Review({ data }: { data: Answer }) {
  const { sub: s, existing } = data, [list, setList] = useList(), { hasScope } = useScope(), A = useAuth(), levels = useLevels(s.level.platformer ? "platformer" : "classic");
  const own = data.own && !A.isAdmin, [editing, setEditing] = useState(false), [tools, setTools] = useState(false);
  // a link without "list" to a platformer submission: show it in its own list
  useEffect(() => { const m = s.level.platformer ? "platformer" : "classic"; if (m !== list) setList(m); }, [s.level.platformer]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useStaffSave<Record<string, unknown>>("adSubSave", { loading: "Updating submission...", success: "Submission updated successfully!", error: "Failed to update submission: " });
  const start = splitNote(s.reviewer_notes), values = { status: s.status as SubStatus | null, denial_reason: start.reason as string | null, reviewer_notes: (start.note || null) as string | null, private_reviewer_notes: (s.private_notes || null) as string | null, delete_record_on_deny: false };
  const form = useStaffForm({
    formId: "edit-submission-staff", defaultValues: values,
    onSubmit: ({ value: v }) => save.mutateAsync({ id: s.id, uid: s.uid, status: v.status, reviewer_notes: joinNote(v.status === "Denied" ? v.denial_reason : null, v.reviewer_notes), private_notes: v.private_reviewer_notes || "", delete_record: v.status === "Denied" && !!existing && v.delete_record_on_deny }).catch(() => {}),
  });
  useEffect(() => { form.reset(values); }, [JSON.stringify([s.status, s.reviewer_notes, s.private_notes])]); // eslint-disable-line react-hooks/exhaustive-deps
  const l = levels.find((x) => Number(x.id) === s.level.id), copy = s.cid && l ? l.custom_copies?.find((c) => String(c.id) === s.cid) : undefined, itself = !!s.cid && s.cid === String(s.level.level_id);
  const copyIs = !s.cid ? "" : itself ? "Allowed" : copy?.status || "Unknown";
  return (
    <>
      {existing && (
        <Notice className="px-2 py-1" action={<Link to="/staff/records/$id" params={{ id: existing.id }} search={listParam(list)} target="_blank"><Button className="w-full gap-2" variant="secondary">Open record <ExternalLink /></Button></Link>}>This user already has a record for this level, this submission might be an update.</Notice>
      )}
      {own && <Notice bad>You cannot edit your own submission.</Notice>}
      {s.level.gone && <Notice bad>This level is no longer on the list, so this submission can only be denied.</Notice>}
      {data.queue && <Notice>This submission is currently {data.queue.position} in the {data.queue.priority ? "priority" : ""} queue.</Notice>}
      {data.dupes.length > 0 && (
        <Notice bad>
          The same video URL was also used by {data.dupes.length === 1 ? "another user on the following submission" : "(an)other user(s) on the following submissions"}, this might be a duplicated account or impersonator:
          <ul className="list-disc list-inside">
            {data.dupes.map((d, i) => (
              <Link key={i} to={d.id ? "/staff/submissions/$id" : "/staff/records/$id"} params={{ id: (d.id || d.record)! }} search={listParam(d.level.platformer ? "platformer" : "classic")}>
                <li className="underline underline-offset-2 ml-8 hover:text-primary">{levelPrefix(d.level)}{d.level.name} - {d.user?.name}{d.created ? " (" + (d.id ? "Submitted" : "Record added") + " on " + day(d.created) + ")" : ""}<ExternalLink className="inline align-top size-4 ml-2" /></li>
              </Link>
            ))}
          </ul>
        </Notice>
      )}
      <div className="flex flex-col my-4 gap-4">
        <div className="flex flex-col xl:flex-row w-full items-center justify-center gap-4">
          <div className="w-full xl:w-1/2 h-full rounded-xl"><VideoPlayer videoUrl={s.video} /></div>
          <div className="max-xl:w-full xl:w-5/12 xl:border-l-2 xl:border-secondary-light p-2 xl:pl-6 xl:ml-6">
            <form id="edit-submission-staff" onSubmit={submits(form)}>
              <FieldsDisabledProvider value={own || save.isPending}>
                <h2 className="text-3xl font-semibold leading-tight">
                  <span className="text-secondary-light">{s.level.gone ? "" : levelPrefix(s.level).trim()}</span>{" "}
                  {s.level.gone ? s.level.name : <Link to="/list/$id" params={{ id: String(s.level.id) }} search={listParam(list)} target="_blank">{s.level.name}</Link>}
                  {s.locked && <LockKeyhole className="inline size-10 text-destructive" />}
                </h2>
                {!s.level.position && !s.level.legacy && s.level.requires_raw_footage ? (
                  <div className="flex items-center gap-2 text-pending"><Info className="size-8" /><p className="border-l border-pending pl-2 my-2">This pending level is expected to place in the top 400 and requires raw footage to be submitted.</p></div>
                ) : null}
                <Field label="Submitted by:">
                  <div className="flex items-center gap-2">
                    <UserTags highContrast showFullName item={s.user} />
                    {s.user?.discord && <DiscordLink id={s.user.discord} />}
                    <p>{data.records ? data.records + " records" : "No accepted records yet"}</p>
                  </div>
                </Field>
                <Separator className="my-2" />
                <div className="flex flex-col xl:flex-row xl:justify-between">
                  <div>
                    <div className="flex flex-wrap gap-x-8">
                      <Field label="Device:"><p>{s.mobile ? "Mobile" : "PC"}</p></Field>
                      <Field label="Mod menu:"><p>{s.mod || "N/A"}</p></Field>
                      {!!s.ct && <Field label="Completion time:"><p>{fmtTime(s.ct)}</p></Field>}
                      <Field label="Custom Copy ID:">
                        <div className={copyIs === "Allowed" ? "text-confirm" : copyIs === "Banned" ? "text-destructive" : copyIs === "Unknown" ? "text-claimed" : ""}>
                          {s.cid || "N/A"}
                          {s.cid && (
                            <Tooltip.Root>
                              <Tooltip.Trigger asChild><Info className="inline size-4 ml-1" /></Tooltip.Trigger>
                              <Tooltip.Portal><Tooltip.Content sideOffset={4} className="z-50 bg-transparent border-none animate-in fade-in-0 zoom-in-95">
                                {itself ? <p className="p-2 bg-secondary-light rounded-xl">This is the level&apos;s own ID.</p> : <CopyCard id={s.cid} copy={copy} />}
                              </Tooltip.Content></Tooltip.Portal>
                            </Tooltip.Root>
                          )}
                        </div>
                      </Field>
                    </div>
                    <Field label="Completion link:"><Url url={s.video} /></Field>
                    <Field label="Raw footage link:"><Url url={s.raw} /></Field>
                  </div>
                  <div className="flex items-center gap-2 self-end xl:self-auto">
                    <Tip text="Edit full submission data" side="top"><Pencil role="button" tabIndex={0} aria-label="Edit full submission data" className="size-8 cursor-pointer hover:text-secondary-light" onClick={() => setEditing(true)} onKeyDown={(e) => { if (e.key === "Enter") setEditing(true); }} /></Tip>
                    {hasScope("submission_edit_with_raw_footage") && <Tip text="Open tools" side="top"><PencilRuler role="button" tabIndex={0} aria-label="Open tools" className="h-8 w-8 cursor-pointer hover:text-secondary-light" onClick={() => setTools(true)} onKeyDown={(e) => { if (e.key === "Enter") setTools(true); }} /></Tip>}
                  </div>
                </div>
                <Separator className="my-2" />
                <div className="flex flex-col xl:flex-row gap-4 mb-4">
                  <form.AppField name="status">{(x) => <x.SubmissionStatusField placeholder="Status" label="Status" />}</form.AppField>
                  <form.AppField name="reviewer_notes">{(x) => <x.TextAreaField placeholder="Public reviewer notes" label="Reviewer notes" classname="bg-none hover:bg-none" />}</form.AppField>
                  <form.AppField name="private_reviewer_notes">{(x) => <x.TextAreaField placeholder="Private notes (for other reviewers only)" label="Private notes" classname="bg-none hover:bg-none" />}</form.AppField>
                </div>
                <form.Subscribe selector={(f) => f.values.status}>{(status) => status === "Denied" && (
                  <>
                    <div className="mb-4">
                      <form.AppField name="denial_reason" listeners={{ onChange: ({ value }) => { const now = form.getFieldValue("reviewer_notes"); if (!now || Object.values(REASONS).includes(now)) form.setFieldValue("reviewer_notes", REASONS[value || ""] || null); } }}>
                        {(x) => <x.DropdownField label="Denial reason" placeholder="Select a reason" allowNull options={Object.keys(REASONS)} />}
                      </form.AppField>
                    </div>
                    {existing && <form.AppField name="delete_record_on_deny">{(x) => <x.CheckboxField hideLabelAndErrors switchLabel="Also delete the existing record when denying this submission" />}</form.AppField>}
                  </>
                )}</form.Subscribe>
                <form.AppForm><form.SubscribeButton label="Save changes" classname="w-full" /></form.AppForm>
              </FieldsDisabledProvider>
            </form>
          </div>
        </div>
        <SmallTable title="Level Notes" rows={data.notes} head={["Date", "Type", "Note"]} cells={(n) => [n.at ? day(n.at) : "N/A", n.k === "reviewer" ? "ReviewerNotes" : "PublicNotes", n.x]} />
        <SmallTable title="Level Updates" rows={data.updates} head={["Date", "Type", "Changelog / Notes"]} cells={(u) => [u.d ? day(Date.parse(u.d + "T12:00:00")) : "N/A", ({ buff: "Buff", nerf: "Nerf", balance: "Balance", bugfix: "Bugfix" } as Record<string, string>)[u.t] || "Other", u.x]} />
        <History rows={data.history} sub={s} />
      </div>
      <EditSheet open={editing} onOpenChange={setEditing} sub={s} list={list} own={own} raw={needsRaw(l || s.level, list)} />
      {tools && <Tools url={s.raw} onClose={() => setTools(false)} />}
    </>
  );
}

function CopyCard({ id, copy }: { id: string; copy?: { type: string | null; notes: string | null; status?: string } }) {
  return (
    <div className="max-w-xs w-full rounded-xl border p-2 transition-colors bg-background-light">
      <div className="flex justify-between items-center mb-2 gap-2"><div className="flex items-center gap-2">{copy && <CopyTag item={copy.type || "Unknown"} />}</div></div>
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-semibold text-2xl">ID: {id}</h4>
        <span className={cn("text-sm font-medium uppercase", copy?.status === "Banned" ? "text-destructive" : copy ? "text-confirm" : "text-claimed")}>{copy?.status ?? "Unknown"}</span>
      </div>
      <p className="text-left text-secondary-light">Notes: {copy ? copy.notes || "No description provided." : "This custom copy ID has not been reviewed yet."}</p>
    </div>
  );
}

const SMALL = "clamp-[text-xs-sm-clamp]", HEAD = SMALL + " px-0.5 lg:p-2 bg-transparent hover:!bg-transparent", CELL = "px-0.5 py-2 lg:px-2";
function SmallTable<T extends { id: string }>({ title, rows, head, cells }: { title: string; rows: T[]; head: string[]; cells: (x: T) => string[] }) {
  if (!rows.length) return null;
  return (
    <div className="flex flex-col items-center w-full gap-4">
      <h2 className="flex items-center gap-2">{title} ({rows.length})</h2>
      <DataTable rows={rows} id={(x) => x.id} wrapperClass="w-full" tableClass="w-full" rowClass={() => "w-full"} className={{ head: HEAD, cell: CELL }} columns={head.map((h, i) => ({ head: h, cell: (x: T) => <p className={SMALL}>{cells(x)[i]}</p> }))} />
    </div>
  );
}

function History({ rows, sub }: { rows: Entry[]; sub: Sub }) {
  const [open, setOpen] = useState(false), text = (t?: React.ReactNode) => (t ? <p className={SMALL + " text-secondary-foreground"}>{t}</p> : null);
  return (
    <div className="flex flex-col items-center w-full gap-4">
      <h2 className="flex items-center gap-2">
        History ({rows.length})
        {rows.some((r) => r.status === "Denied") && <Tip side="right" text="This submission was previously denied"><TriangleAlert className="h-10 w-10 text-destructive" /></Tip>}
      </h2>
      <DataTable rows={rows} id={(r) => rows.indexOf(r)} wrapperClass="w-full" tableClass="w-full" rowClass={() => "w-full"} className={{ head: HEAD, cell: CELL }} columns={[
        { head: "Status", cell: (r) => <div className="flex items-center gap-2">{r.locked && <LockKeyhole className="text-destructive" />}<StatusTag item={r.status} /></div> },
        { head: "Notes", cell: (r) => (r.status === "Pending" ? text(r.user_notes && "User: " + r.user_notes) : text(r.reviewer_notes && "Reviewer: " + r.reviewer_notes)) },
        { head: "Private Notes", cell: (r) => (r.status !== "Pending" ? text(r.private_notes) : null) },
        { head: "Reviewer", cell: (r) => (r.reviewer ? <UserTags highContrast item={r.reviewer} /> : null) },
        { head: "Date", cell: (r) => <p className={SMALL + " "}>{dayTime(r.t)}</p> },
      ]} />
      <Button variant="outline" onClick={() => setOpen(true)}>View full history changes</Button>
      {open && <HistoryDialog rows={rows} sub={sub} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** "View full history changes": every version of the submission, one at a time */
function HistoryDialog({ rows, sub, onClose }: { rows: Entry[]; sub: Sub; onClose: () => void }) {
  const [i, setI] = useState(0), c = rows[Math.min(i, rows.length - 1)], off = "opacity-25 cursor-not-allowed", arrow = "h-10 w-10 hover:text-secondary-light cursor-pointer";
  const Big = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="flex flex-col items-center"><h3 className="font-bold">{label}</h3>{children}</div>;
  return (
    <Dialog title={levelPrefix(sub.level) + sub.level.name} titleClass="hidden" className="max-w-3xl w-full lg:max-w-3xl" onClose={onClose}>
      <div className="flex flex-col gap-4 items-center">
        <h2 className="text-3xl font-semibold"><span className="text-secondary-light">{levelPrefix(sub.level).trim()}</span> {sub.level.gone ? sub.level.name : <Link to="/list/$id" params={{ id: String(sub.level.id) }} target="_blank">{sub.level.name}</Link>}</h2>
        <h3 className="flex items-center font-bold">Submitted by: <UserTags highContrast showFullName item={sub.user} /></h3>
        <Separator className="my-2" />
        <div className="flex flex-col gap-4 items-center min-h-[40vh]">
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-2">
            <Field label="Device:"><p>{c.mobile ? "Mobile" : "PC"}</p></Field>
            <Field label="Mod menu:"><p>{c.mod || "N/A"}</p></Field>
            {!!c.ct && <Field label="Completion time:"><p>{fmtTime(c.ct)}</p></Field>}
            <Field label="Custom Copy ID:"><p>{c.cid || "N/A"}</p></Field>
          </div>
          <Big label="Completion link:"><Url url={c.video} /></Big>
          <Big label="Raw footage link:"><Url url={c.raw} /></Big>
          <div className="flex">
            <Field label="Status:"><StatusTag item={c.status} /></Field>
            <div className="ml-8 flex flex-col"><h3 className="font-bold">Reviewer:</h3><UserTags highContrast items={c.reviewer ? [c.reviewer] : []} /></div>
          </div>
          <div className="flex flex-col max-w-lg"><h3 className="font-bold">{c.status === "Pending" ? "User notes:" : "Reviewer notes:"}</h3><p>{(c.status === "Pending" ? c.user_notes : c.reviewer_notes) || "None"}</p></div>
          {c.status !== "Pending" && <div className="flex flex-col max-w-lg"><h3 className="font-bold">Private notes:</h3><p>{c.private_notes || "None"}</p></div>}
        </div>
        <Separator className="my-2" />
        <div className="flex gap-4 items-center">
          <Tip text="Next Entry" side="top"><ChevronLeft role="button" aria-label="Next Entry" className={cn(arrow, i === 0 && off)} onClick={() => i > 0 && setI(i - 1)} /></Tip>
          <div className="flex flex-col items-center xl:w-lg"><h2>{dayTime(c.t)}</h2><h3>Entry {rows.length - i} of {rows.length}</h3></div>
          <Tip text="Previous Entry" side="top"><ChevronRight role="button" aria-label="Previous Entry" className={cn(arrow, i === rows.length - 1 && off)} onClick={() => i < rows.length - 1 && setI(i + 1)} /></Tip>
        </div>
      </div>
    </Dialog>
  );
}

/** the pencil: "Edit submission" */
function EditSheet({ open, onOpenChange, sub: s, list, own, raw }: SheetState & { sub: Sub; list: Mode; own: boolean; raw: boolean }) {
  const save = useStaffSave<Record<string, unknown>>("adSubSave", { loading: "Updating submission...", success: "Submission updated successfully!", error: "Failed to update submission: " }, () => onOpenChange(false));
  const values = { video_url: (s.video || null) as string | null, mobile: s.mobile as boolean | null, mod_menu: (s.mod || null) as string | null, completion_time: (s.ct || null) as number | null, custom_copy_id: (s.cid ? Number(s.cid) : null) as number | null, raw_url: (s.raw || null) as string | null, status: s.status as SubStatus | null, reviewer_notes: (s.reviewer_notes || null) as string | null, private_reviewer_notes: (s.private_notes || null) as string | null, locked: s.locked };
  const schema = z.object({ video_url: z.string({ error: "No completion video URL provided." }).pipe(z.url()), mobile: z.boolean({ error: "No device selected." }), mod_menu: z.string({ error: "No valid mod menu selected." }), completion_time: list === "platformer" ? z.number({ error: "Completion time is required for platformer submissions." }) : z.any(), custom_copy_id: z.number().nullable(), raw_url: z.url().nullable(), status: z.string(), reviewer_notes: z.string().nullable(), private_reviewer_notes: z.string().nullable(), locked: z.boolean() });
  const form = useStaffForm({
    formId: "edit-submission-staff-sheet", defaultValues: values, validators: { onChangeAsyncDebounceMs: 500, onChange: schema as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ id: s.id, uid: s.uid, status: v.status, reviewer_notes: v.reviewer_notes || "", private_notes: v.private_reviewer_notes || "", d: { video: v.video_url, raw: v.raw_url || "", mobile: v.mobile, mod: v.mod_menu, cid: v.custom_copy_id, ct: v.completion_time || 0, locked: v.locked } }).catch(() => {}),
  });
  useEffect(() => { form.reset(values); }, [JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Edit submission" sub="Update this submission's details and manage its lock status.">
      <form id="edit-submission-staff-sheet" onSubmit={submits(form)}>
        <FieldsDisabledProvider value={own || save.isPending}>
          <SheetFields>
            <form.AppField name="video_url">{(x) => <x.URLField label="Completion Link" required placeholder="Video link to the completion" />}</form.AppField>
            <form.AppField name="mobile">{(x) => <x.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" required placeholder="Device used" />}</form.AppField>
            <form.AppField name="mod_menu">{(x) => <x.DropdownField options={s.mod && !MOD_MENUS.includes(s.mod) ? [...MOD_MENUS, s.mod] : MOD_MENUS} label="Mod Menu" required placeholder="Mod menu used" />}</form.AppField>
            {list === "platformer" && <form.AppField name="completion_time">{(x) => <x.CompletionTimeField label="Completion Time" required />}</form.AppField>}
            <form.AppField name="custom_copy_id">{(x) => <x.NumberField label="Custom ID" placeholder="ID of the level copy" />}</form.AppField>
            <form.AppField name="raw_url">{(x) => <x.URLField showErrorsEvenIfUntouched label="Raw Footage" placeholder="Raw footage link" required={raw} />}</form.AppField>
            <form.AppField name="status">{(x) => <x.SubmissionStatusField label="Status" placeholder="Select status" />}</form.AppField>
            <form.AppField name="reviewer_notes">{(x) => <x.TextAreaField label="Reviewer Notes" placeholder="Reviewer Notes" />}</form.AppField>
            <form.AppField name="private_reviewer_notes">{(x) => <x.TextAreaField label="Private Notes" placeholder="Private Notes (for reviewers only)" />}</form.AppField>
            <form.AppField name="locked">{(x) => <x.CheckboxField label="Lock submission" switchLabel="Prevents the user from being able to edit this submission" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Save changes" classname="w-11/12" /></form.AppForm></SheetFooter>
        </FieldsDisabledProvider>
      </form>
    </Sheet>
  );
}

type Probe = { exif: { data?: Record<string, unknown>[]; error?: string }; ffprobe: { data?: { streams: Record<string, never>[] }; error?: string } };
/** the pencil and ruler: "Tools" with the Exif Checker */
function Tools({ url, onClose }: { url: string; onClose: () => void }) {
  const A = useAuth(), [busy, setBusy] = useState(false), [res, setRes] = useState<Probe | null>(null);
  const form = useStaffForm({
    defaultValues: { url: (url || null) as string | null }, validators: { onChange: z.object({ url: z.url() }) as never },
    onSubmit: async ({ value }) => {
      setBusy(true);
      const { act } = await import("../components/Toaster");
      const r = await act<Probe & { ok?: boolean; message?: string }>({ loading: "Fetching file data...", success: "File data fetched successfully!", error: "Failed to fetch file data: " }, () => A.call<Probe>("sqProbe", { url: value.url }) as Promise<Probe & { ok?: boolean; message?: string }>);
      setBusy(false); if (r.ok !== false) setRes(r);
    },
  });
  return (
    <Dialog title="Tools" sub="Reviewer tools for submissions." onClose={onClose}>
      <Tabs tabs={[{ value: "exif", label: "Exif Checker" }]} value="exif" onChange={() => {}}>
        <div>
          <FieldsDisabledProvider value={busy}>
            <form onSubmit={submits(form)} className="flex flex-col gap-4">
              <form.AppField name="url">{(x) => <x.URLField label="Raw URL" placeholder="Link to the file to analyze" required />}</form.AppField>
              <form.AppForm><form.SubscribeButton label="Fetch data" /></form.AppForm>
            </form>
          </FieldsDisabledProvider>
          {res && <Suspense fallback={<Load />}><Tree probe={res} /></Suspense>}
        </div>
      </Tabs>
    </Dialog>
  );
}
