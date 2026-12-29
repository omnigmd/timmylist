import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useMemo, useState } from "react";
import Markdown from "react-markdown";
import { guidelineFiles, keepList, pageNo, text, useList, useUrl, type Mode } from "../lib/url";
import { Pager } from "../components/Picker";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ExternalLink, Info, LockKeyhole } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "../lib/cn";
import { z } from "zod";
import { FieldsDisabledProvider, formOptions, submits, useAppForm } from "../components/useAppForm";
import { get, type Level } from "../lib/api";
import { BAD_LINK, videoLink } from "../lib/videoLink";
import { DataTable } from "../components/ui/table";
import { useAuth } from "../lib/auth";
import { LevelRow, ListTabs, fmtDate, fmtTime } from "../components/aredl";
import { VirtualList } from "../components/VirtualList";
import { Dialog } from "../components/SettingsDialog";
import { act, toast } from "../components/Toaster";
import { meta } from "../lib/meta";

// AREDL's record submission page: the form and your previous submissions on the left, the main rules on the right.
export const Route = createFileRoute("/submissions")({
  loaderDeps: ({ search }) => ({ list: ((search as { list?: string }).list === "platformer" ? "platformer" : "classic") as Mode }),
  loader: async ({ deps: { list } }) => {
    const [levels, guidelines] = await Promise.all([
      get<Level[]>("/levels"),
      fetch(guidelineFiles(list) + "Submission_Page.md").then((r) => (r.ok ? r.text() : "Failed to load guidelines summary.")).catch(() => "Failed to fetch guidelines summary."),
    ]);
    return { levels, guidelines };
  },
  head: () => ({ meta: meta({ title: "Record Submissions" }) }),
  component: Submissions,
});

const MODS = ["None", "Mega Hack v9", "Mega Hack v8", "Mega Hack v7", "Mega Hack v6", "QOLMod", "Eclipse", "iCreate", "Prism Menu", "GDHM", "GDH", "Other (specify in notes)"];
// AREDL's submission statuses, in its order; Timmylist's queue stages map onto them
const STATUSES = ["Pending", "Claimed", "UnderConsideration", "UnderReview", "CopyReview", "Denied", "Accepted"];
/** "UnderReview" -> "Under Review" */
const camel = (x: string) => x.replace(/([a-z])([A-Z])/g, "$1 $2");
const statusOf = (i: { s: string; qs?: string }) => i.s === "declined" ? "Denied" : i.s === "accepted" ? "Accepted" : i.qs === "claimed" ? "Claimed" : i.qs === "consider" ? "UnderConsideration" : i.qs === "review" ? "UnderReview" : i.qs === "copy" ? "CopyReview" : "Pending";

// AREDL's status colours (its row label uses bg-X-transparent border-X)
const ROW_STATUS: Record<string, string> = { Pending: "bg-pending-transparent border-pending", Claimed: "bg-claimed-transparent border-claimed", UnderConsideration: "bg-claimed-transparent border-claimed", UnderReview: "bg-purple-transparent border-purple", CopyReview: "bg-cyan-transparent border-cyan", Denied: "bg-destructive-transparent border-destructive", Accepted: "bg-confirm-transparent border-confirm" };
const PER_PAGE = 10;
const GONE = "A level that is no longer on the list";

// AREDL's submission schema (submission-*.js), with its own messages
type Values = { list: Mode; level: Pick<Level, "id" | "name" | "position" | "level_id" | "requires_raw_footage"> | null; video_url: string | null; completion_time: number | null; mobile: boolean | null; mod_menu: string | null; custom_copy_id: number | null; raw_url: string | null; user_notes: string | null };
const top400 = (l: Values["level"]) => l?.position != null && l.position <= 400;
/** raw footage: every platformer level, the top 400, and (only a red star, no error) pending levels the staff marked */
const needsRaw = (level: Values["level"], list: Mode) => list === "platformer" || top400(level) || (level?.position == null && !!level?.requires_raw_footage);
const submissionSchema = z.object({
  list: z.enum(["classic", "platformer"]),
  // every message shows next to its field at once: an empty field must not keep the raw footage rule below from being checked
  level: z.any().refine((l) => !!l, "No level selected."),
  video_url: z.url().nullable().refine((v) => !!v, "No completion video URL provided."),
  completion_time: z.number().min(0).nullable(),
  mobile: z.boolean().nullable().refine((m) => m !== null, "No device selected."),
  mod_menu: z.string().nullable().refine((m) => !!m && MODS.includes(m), "No valid mod menu selected."),
  custom_copy_id: z.number().nullable(),
  raw_url: z.url().nullable(),
  user_notes: z.string().max(300).nullable(),
}).superRefine((v, ctx) => {
  if (v.list === "platformer" && !v.completion_time) ctx.addIssue({ code: "custom", path: ["completion_time"], message: "Completion time is required for platformer submissions." });
  if (!v.raw_url?.trim() && (v.list === "platformer" || top400(v.level)))
    ctx.addIssue({ code: "custom", path: ["raw_url"], message: v.list === "platformer" ? "Raw footage is required for platformer submissions." : "Raw footage is required for levels in the top 400." });
});
/** a filled in form the way it is saved. Like on AREDL, a raw footage link that only repeats the video and a custom ID that is the level's own are left out. */
const details = (v: Values) => ({
  dev: v.mobile ? "Mobile" : "PC", mod: v.mod_menu!, cid: v.custom_copy_id == null || v.custom_copy_id === v.level?.level_id ? "" : String(v.custom_copy_id),
  raw: !needsRaw(v.level, v.list) && v.raw_url?.trim() === v.video_url?.trim() ? "" : (v.raw_url ?? "").trim(), notes: (v.user_notes ?? "").trim(),
});

type Queue = { total: number; raw: number; priority: number; praw?: number };
type Item = { qt?: number; qp?: number; pq?: number; ct?: number; id: string; lvl: number; ln?: string; v?: string; s: string; qs?: string; r?: string; ts?: number; n?: string; dev?: string; mod?: string; cid?: string; raw?: string; sts?: number; ps?: string; pr?: string; pt?: number; pst?: number; pn?: string; ed?: number; lk?: number };

const Closed = ({ list }: { list: "classic" | "platformer" }) => (
  <div className="m-7 p-4 bg-red-900/30 rounded-lg text-center">
    <span className="text-lg font-semibold text-red-200">{list === "classic" ? "Classic" : "Platformer"} submissions are currently closed, please try again later.</span>
  </div>
);

// AREDL's "Edit Submission" window: click one of your submissions to see its history (with the reviewer's reason)
// and change it. A reviewed submission goes back into the queue as pending (/api/social "subUpdate").
// AREDL's ColoredTagClassName per submission status (partials/Tags.tsx)
const TAG: Record<string, string> = { Pending: "bg-pending-transparent text-pending-light border-pending ", Claimed: "bg-claimed-transparent text-claimed-light border-claimed", UnderConsideration: "bg-claimed-transparent text-claimed-light border-claimed", CopyReview: "bg-cyan-transparent text-cyan-light border-cyan", Denied: "bg-destructive-transparent text-destructive-light border-destructive", Accepted: "bg-confirm-transparent text-confirm-light border-confirm", UnderReview: "bg-purple-transparent text-purple-light border-purple" };
// AREDL's message for each status in the Edit Submission window
const STATUS_TEXT: Record<string, string> = {
  Pending: "This submission is currently pending. You are still able to edit it until it is assigned to a reviewer.",
  Accepted: "This submission has been accepted and is now a record. You can update it here, but it will have to go through the review process again.",
  Denied: "This submission has been rejected. You can update it here, and it will be reviewed again.",
  Claimed: "This submission has been claimed by a reviewer and is currently being reviewed. You are not able to edit it until the review is complete. After a few hours, if the reviewer has not finished their review, the submission will be set back to Pending.",
  UnderConsideration: "This submission has been reviewed but requires further input from other staff members. You are not able to edit it until another staff member has reviewed it.",
  UnderReview: "This submission has been reviewed but requires further input from other staff members. It has been sent to the main queue, and you are not able to edit it until another staff member has reviewed it.",
  CopyReview: "This submission has been reviewed but the copy you used to play the level needs to be checked, and has been forwarded to our copy review staff.",
};
// A reviewer note that starts with "[Reason]" (a ready-made denial reason picked in the staff panel) shows the reason as a red label
function NoteText({ n }: { n: string }) {
  const m = /^(Reviewer: )\[([^\]]{1,60})\]\s*([\s\S]*)$/.exec(n);
  if (!m) return <p className="clamp-[text-xs-sm-clamp] text-secondary-foreground">{n}</p>;
  return (
    <p className="clamp-[text-xs-sm-clamp] text-secondary-foreground">
      {m[1]}<span className="inline-block rounded-sm px-1.5 mr-1 font-medium bg-destructive-transparent text-destructive-light">{m[2]}</span>{m[3]}
    </p>
  );
}

function history(it: Item) {
  // AREDL: a pending entry shows "You: <your notes>" when you wrote some; a reviewed one "Reviewer: <their notes>" when there are any
  const you = (n?: string) => (n ? "You: " + n : ""), rev = (n?: string) => (n ? "Reviewer: " + n : "");
  const h: { s: string; n: string; t?: number }[] = [];
  if (it.s === "pending") {
    if (it.qs) h.push({ s: statusOf(it), n: rev(it.r), t: it.qt || it.ts });
    h.push({ s: "Pending", n: you(it.n), t: it.ed || it.ts });
    if (it.ps) { const d = it.ps === "declined"; h.push({ s: d ? "Denied" : "Accepted", n: rev(it.pr), t: it.pt }); if (it.pst) h.push({ s: "Pending", n: you(it.pn), t: it.pst }); }
  } else {
    const d = it.s === "declined";
    h.push({ s: d ? "Denied" : "Accepted", n: rev(it.r), t: it.ts });
    if (it.sts) h.push({ s: "Pending", n: you(it.n), t: it.sts });
  }
  return h.filter((x) => x.t);
}
const EDITING = "hover:bg-background-dark"; // the fields of this window get darker when you hover them
function EditSubmission({ it, list, queue, level, open, onClose, onSaved }: { it: Item; list: Mode; queue: Queue | null; level?: Level; open: boolean; onClose: () => void; onSaved: () => void }) {
  const A = useAuth(), status = statusOf(it), [busy, setBusy] = useState(false);
  const locked = !!it.lk || !open || status === "Claimed" || status === "UnderConsideration" || status === "UnderReview";
  const form = useAppForm(formOptions({
    formId: "edit-submission",
    defaultValues: {
      list, level: level ?? { id: it.lvl, name: it.ln || GONE, position: null, level_id: null }, video_url: it.v || null, completion_time: it.ct || null, mobile: it.dev ? it.dev !== "PC" : null, mod_menu: it.mod || null,
      custom_copy_id: Number(it.cid) || null, raw_url: it.raw || null, user_notes: it.n || null,
    } as Values,
    validators: { onChange: submissionSchema },
    onSubmit: async ({ value: v }) => {
      setBusy(true);
      const j = await act({ loading: "Updating submission...", error: "Failed to update submission: ", success: "Submission updated successfully" }, async () => {
        const video = videoLink(v.video_url ?? "");
        return video ? A.call("subUpdate", { id: it.id, video, ...details(v), ...(list === "platformer" ? { ct: v.completion_time } : {}) }) : { ok: false, message: BAD_LINK };
      });
      setBusy(false);
      if (j.ok) { copyWarning(level, details(v).cid); onClose(); setTimeout(onSaved, 600); }
    },
  }));
  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-3">
      <div className="col-span-7">
        <p className={cn(" my-4 px-4 py-2 border-2 rounded-lg", TAG[status], "text-white")}>
          {STATUS_TEXT[status] || "Unknown submission status."}
          {(status === "Pending" || status === "UnderReview") && queue && <QueuePosition it={it} queue={queue} withRaw={!!it.raw || status === "UnderReview"} />}
        </p>
        {!!it.lk && (
          <div className="flex items-center gap-2 text-white my-4 px-4 py-2 border-2 rounded-lg bg-destructive/30 border-destructive">
            <LockKeyhole className=" size-10" />
            <p>This submission has been locked and cannot be edited. If you would like to appeal this decision, please contact us on our discord server.</p>
          </div>
        )}
        <FieldsDisabledProvider value={locked || busy}>
          <form id="edit-submission" className="w-full flex flex-col gap-3 justify-center" onSubmit={submits(form)}>
            <form.AppField name="level">{(field) => <field.LevelField label="Level" levels={[]} placeholder="Select a level" forceDisabled className="hover:bg-background-dark cursor-not-allowed" />}</form.AppField>
            <form.AppField name="video_url">{(field) => <field.URLField label="Completion Link" placeholder="Video link to your completion" classname={"max-w-full " + EDITING} />}</form.AppField>
            <div className="w-full flex flex-wrap gap-3">
              <form.AppField name="mobile">{(field) => <field.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" placeholder="Select a device" classname={EDITING} />}</form.AppField>
              <form.AppField name="mod_menu">{(field) => <field.DropdownField options={MODS} label="Mod Menu" placeholder="Select a mod menu" classname={EDITING} />}</form.AppField>
              <form.AppField name="custom_copy_id">{(field) => <field.NumberField label="Custom ID" placeholder="ID of the copy used" classname={EDITING} />}</form.AppField>
              {list === "platformer" && <form.AppField name="completion_time">{(field) => <field.CompletionTimeField label="Completion Time" />}</form.AppField>}
            </div>
            <form.AppField name="raw_url">{(field) => <field.URLField showErrorsEvenIfUntouched label="Raw Footage" placeholder="Link to your raw footage" classname={"max-w-full " + EDITING} />}</form.AppField>
            <form.AppField name="user_notes">{(field) => <field.TextAreaField label="Additional Notes" placeholder="Anything you'd like the staff to know" classname={"max-w-full " + EDITING} />}</form.AppField>
            <div className="flex justify-center">
              {open ? <form.AppForm><form.SubscribeButton label="Update submission" classname="clamp-[text-lg-xl-clamp] p-4 w-1/2" /></form.AppForm> : <Closed list={list} />}
            </div>
          </form>
        </FieldsDisabledProvider>
      </div>
      <div className="col-span-5 gap-4 flex flex-col">
        <h2>Submission History</h2>
        <SubmissionHistory it={it} />
      </div>
    </div>
  );
}

// where a waiting submission stands in the queue
function QueuePosition({ it, queue, withRaw }: { it: Item; queue: Queue; withRaw: boolean }) {
  return (
    <>
      <br /><br />
      Position in {it.pq ? "priority queue: " : "queue: "}{it.qp || (it.pq ? queue.priority : queue.total)}
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild><Info className="inline-block ml-1 size-4" /></TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content side="right" sideOffset={4} className="z-50 overflow-hidden rounded-md border bg-popover px-2 py-1.5 text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 text-sm max-w-lg">
            <p>
              Submissions are processed differently based on whether they have a raw footage link attached or not. <br />
              {!withRaw ? <>This submission is currently in the<span className="text-primary"> without raw footage </span>sub-queue.<br />There are currently<span className="text-primary"> {it.pq ? queue.priority - (queue.praw ?? 0) : queue.total - queue.raw} </span>submissions in this sub-queue.</>
                : <>There are currently<span className="text-primary"> {it.pq ? queue.priority : queue.total} </span>submissions in queue, including <span className="text-primary"> {it.pq ? queue.praw ?? 0 : queue.raw} </span>with raw footage.</>}
            </p>
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
      <br />
      Total currently pending submissions: {queue.total}
      <br />
      Total priority submissions: {queue.priority}
    </>
  );
}

const SubmissionHistory = ({ it }: { it: Item }) => (
  <div className="relative w-full">
    <DataTable rows={history(it)} id={(h) => h.s + h.t} className={{ head: "clamp-[text-xs-sm-clamp] px-0.5 lg:p-2 bg-transparent hover:!bg-transparent", cell: "px-0.5 py-2 lg:px-2" }}
      columns={[
        { head: "Status", cell: (h) => <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={"group rounded-sm px-2 py-1 font-medium " + TAG[h.s]}><p>{camel(h.s)}</p></div></div> },
        { head: "Notes", cell: (h) => (h.n ? <NoteText n={h.n} /> : null) },
        { head: "Date", cell: (h) => new Date(h.t!).toLocaleString() },
      ]} />
  </div>
);

// AREDL: after sending a record made on another copy of the level, it warns you if staff haven't approved that copy
function copyWarning(level: Level | undefined, raw: string) {
  const id = raw.replace(/\D/g, "");
  if (!id || !level || id === String(level.level_id)) return;
  const copy = level.custom_copies?.find((c) => String(c.id) === id);
  if (copy?.status === "Banned") { toast("The custom copy ID you provided was previously banned. Please contact our support on Discord if you believe this is a mistake. " + (copy.notes ? "Copy Description: " + copy.notes : ""), "warn", 10000); return; }
  if (copy) return;
  toast("The custom copy ID you provided has not been approved by our staff yet. Please contact our support on Discord. (Note that this is simply a warning, your submission has been submitted successfully.)", "warn", 10000);
}

const NEW: Omit<Values, "list"> = { level: null, video_url: null, completion_time: null, mobile: null, mod_menu: null, custom_copy_id: null, raw_url: null, user_notes: null };
/** AREDL's form for a new record. `levels`: the ones of the chosen list. */
function NewSubmission({ list, levels, onSent }: { list: Mode; levels: Level[]; onSent: () => void }) {
  const A = useAuth(), nav = useNavigate();
  const form = useAppForm(formOptions({
    formId: "new-submission",
    defaultValues: { ...NEW, list } as Values,
    validators: { onChange: submissionSchema },
    onSubmit: async ({ value: v }) => {
      if (!A.user || !A.profile) { nav({ to: "/login", search: { redirectTo: location.pathname + location.search } }); return; }
      const user = A.profile.username, video = videoLink(v.video_url ?? ""), base = { lvl: Number(v.level!.id), user, video, ts: Date.now(), uid: A.user.uid, by: user };
      const more = details(v), ct = v.list === "platformer" ? v.completion_time : 0;
      const r = await act({ loading: "Submitting completion...", error: "Failed to submit completion: ", success: "Completion submitted successfully" }, async () => {
        if (!video) return { ok: false, message: BAD_LINK };
        const F = await import("firebase/firestore");
        const own = await A.call<{ banned?: boolean }>("mySet").catch(() => null);
        if (own?.banned) return { ok: false, message: "You have been banned from submitting records." };
        const put = (d: object) => F.addDoc(F.collection(A.db!, "pending"), d);
        // a database that doesn't know the newer details yet gets the time inside the notes, or only the plain submission
        await put({ ...base, ...more, ...(ct ? { ct } : {}) })
          .catch(() => (ct ? put({ ...base, ...more, notes: ("Completion time: " + fmtTime(ct) + (more.notes ? ". " + more.notes : "")).slice(0, 300) }) : Promise.reject())).catch(() => put(base));
        return { ok: true };
      });
      if (r.ok) { copyWarning(levels.find((l) => l.id === v.level!.id), more.cid); clear(); setTimeout(onSent, 800); }
    },
  }));
  // AREDL: after a record is sent, and when you switch lists, everything but the device and mod menu is emptied. This also checks
  // the form once, which is why "Submit Record" is greyed out until everything required is filled in.
  const clear = () => { (["level", "video_url", "completion_time", "custom_copy_id", "raw_url", "user_notes"] as const).forEach((k) => form.resetField(k)); form.setFieldValue("list", list); };
  useEffect(clear, [list]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form id="new-submission" className="w-full flex flex-col gap-3 items-center justify-center p-6" onSubmit={submits(form)}>
      <div className="flex w-full gap-3 justify-center flex-wrap">
        <form.AppField name="level">{(field) => <field.LevelField label="Level" required levels={levels} placeholder="Select a level" />}</form.AppField>
        <form.AppField name="video_url">{(field) => <field.URLField label="Completion Link" required placeholder="Video link to your completion" />}</form.AppField>
        <form.AppField name="mobile">{(field) => <field.DropdownBooleanField optionDisabled="PC" optionEnabled="Mobile" label="Device" required placeholder="Select a device" />}</form.AppField>
        <form.AppField name="mod_menu">{(field) => <field.DropdownField options={MODS} label="Mod Menu" required placeholder="Select a mod menu" />}</form.AppField>
      </div>
      <div className="w-full justify-center flex flex-wrap gap-3">
        {list === "platformer" && <form.AppField name="completion_time">{(field) => <field.CompletionTimeField label="Completion Time" required />}</form.AppField>}
        <form.AppField name="custom_copy_id">{(field) => <field.NumberField label="Custom ID" placeholder="ID of the level copy used" />}</form.AppField>
        {/* AREDL: the red star appears once the chosen level needs raw footage, and the error shows right away */}
        <form.Subscribe selector={(s) => s.values.level}>
          {(level) => <form.AppField name="raw_url">{(field) => <field.URLField showErrorsEvenIfUntouched label="Raw Footage" placeholder="Link to your raw footage" required={!!level && needsRaw(level, list)} />}</form.AppField>}
        </form.Subscribe>
        <form.AppField name="user_notes">{(field) => <field.TextField label="Additional Notes" placeholder="Anything you'd like the staff to know" />}</form.AppField>
      </div>
      <p className="text-center text-secondary-foreground">By submitting this record, you acknowledge that it follows the{" "}<Link to="/guidelines" search={keepList} className="text-primary font-bold hover:underline transition-colors">submission guidelines</Link>.</p>
      <form.AppForm><form.SubscribeButton label="Submit Record" classname="clamp-[text-sm-2xl-clamp] p-6 w-1/2" /></form.AppForm>
    </form>
  );
}

const flag = (v: unknown) => (typeof v === "boolean" ? v : undefined);
/** AREDL's "Previous Submissions": its filters and page are in the address, and a row opens the Edit Submission window */
function PreviousSubmissions({ list, levels, items, queue, open, reload, scrollElement }: { scrollElement: HTMLElement | null; list: Mode; levels: Level[]; items: Item[]; queue: Queue | null; open: boolean; reload: () => void }) {
  const [level, setLevel] = useUrl("level", "", text(), true), [status] = useUrl("status", "", text(), true), [mobile] = useUrl<boolean | null>("mobile", null, flag, true);
  const [page, setPage] = useUrl("page", 1, pageNo, true);
  const [edit, setEdit] = useState<Item | null>(null);
  const lv = (id: string | number) => levels.find((l) => String(l.id) === String(id));
  const form = useAppForm({
    defaultValues: { level: lv(level) ?? null, status: status || null, mobile },
    listeners: { onChangeDebounceMs: 500, onChange: ({ formApi }) => { const v = formApi.state.values; setLevel(v.level ? String(v.level.id) : "", { status: v.status ?? undefined, mobile: v.mobile ?? undefined, page: undefined }); } },
  });
  const shown = useMemo(() => items.filter((i) => (!level || String(i.lvl) === level) && (!status || statusOf(i) === status) && (mobile === null || (!!i.dev && i.dev !== "PC") === mobile)), [items, level, status, mobile]);
  const now = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE), pages = Math.max(1, Math.ceil(shown.length / PER_PAGE)), pager = <Pager page={page} pages={pages} setPage={setPage} />;
  return (
    <div className="w-full mt-1">
      <div className="flex p-2 flex-col gap-2 items-start lg:flex-row  lg:justify-between lg:items-end ">
        <div className="flex gap-2 ">
          <form.AppField name="level">{(field) => <field.LevelField label="Level" levels={levels.filter((l) => !l.upcoming && !!l.platformer === (list === "platformer"))} placeholder="All" />}</form.AppField>
          <form.AppField name="mobile">{(field) => <field.DropdownBooleanField label="Device" optionDisabled="PC" optionEnabled="Mobile" placeholder="All" allowNull />}</form.AppField>
          <form.AppField name="status">{(field) => <field.DropdownField label="Status" placeholder="All" allowNull options={STATUSES} optionsDisplay={STATUSES.map(camel)} />}</form.AppField>
        </div>
        {pager}
      </div>
      {!shown.length ? <p className="mt-5 text-center text-secondary-light text-lg font-medium">No submissions found.</p> : (
        <>
          <div className="flex h-full min-h-0 w-full flex-col">
            <VirtualList items={now} estimateSize={() => 100} overscan={10} getItemKey={(i) => now[i].id} className="min-h-0 flex-1 w-full" scrollElement={scrollElement} renderItem={(i) => { const l = lv(i.lvl), st = statusOf(i); return (
              <LevelRow id={i.lvl} position={l?.position ?? null} name={l?.name || i.ln || GONE} sub="" thumb={l?.thumbnail}
                label={"Open your submission for " + (l?.name || i.ln || "this level")} onClick={() => setEdit(i)}
                extra={<>
                  {/* AREDL: the status label and when it last changed */}
                  <div className={cn("clamp-[px-1-4-clamp] py-1 backdrop-brightness-50 text-shadow-3 uppercase w-fit clamp-[text-2xs-lg-clamp] rounded-lg font-semibold", ROW_STATUS[st], "text-secondary-foreground saturate-250 brightness-100 border")}><p className="text-shadow-3">{camel(st)}</p></div>
                  <div className="flex flex-col justify-center clamp-[px-0-2-clamp] text-right clamp-[text-2xs-xl-clamp] font-medium text-shadow-3"><p className="clamp-[text-2xs-base-clamp] font-thin text-shadow-3 text-nowrap">Last updated on:</p>{i.ts ? fmtDate(new Date(i.ts).toISOString()) : ""}</div>
                </>} />
            ); }} />
          </div>
          <div className="p-2">{pager}</div>
        </>
      )}
      {edit && (
        <Dialog focusSelf bare className="w-full focus:outline-none focus:ring-0" title="Edit Submission" sub="View and edit details of your submission. If your submission has already been reviewed and accepted/denied, editing it will make it go back into the queue as pending. It will however retain the position it had at the time it was initially reviewed." onClose={() => setEdit(null)}>
          <EditSubmission it={edit} list={lv(edit.lvl)?.platformer ? "platformer" : "classic"} queue={queue} level={lv(edit.lvl)} open={open} onClose={() => setEdit(null)} onSaved={reload} />
        </Dialog>
      )}
    </div>
  );
}

function Submissions() {
  const { levels, guidelines } = Route.useLoaderData();
  const A = useAuth();
  const [mode, setMode] = useList();
  const [queue, setQueue] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  const [mine, setMine] = useState<Item[] | null>(null);
  const [q, setQ] = useState<Queue | null>(null), [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    let on = true;
    fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "subOpen", list: mode }) }).then((r) => r.json()).then((j) => on && j?.ok && setOpen(j.open !== false)).catch(() => {});
    return () => { on = false; };
  }, [mode]);
  // AREDL: each list has its own queue
  useEffect(() => { let on = true; fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "queueCount", list: mode }) }).then((r) => r.json()).then((j) => on && j?.ok && setQueue(j.n)).catch(() => {}); return () => { on = false; }; }, [mode]);
  const loadMine = () => { if (A.ready && !A.user) { setMine([]); return; } if (A.user && A.profile) A.call<{ items: Item[]; queue?: Queue }>("myRecords", {}).then((j) => { setMine(j.items || []); setQ(j.queue || null); }, () => setMine([])); };
  useEffect(loadMine, [A.ready, A.user, A.profile]);
  return (
    <div className="flex flex-col lg:flex-row gap-3">
      <div className="w-full lg:w-7/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl py-2">
        <ScrollArea className="h-full" viewportRef={setScroller}>
          <div className="h-full items-center flex flex-col mx-3 clamp-[pt-4-14-clamp]">
            <h1 className="text-3xl font-bold text-secondary-foreground">RECORD SUBMISSION</h1>
            <p className="text-center text-secondary-light py-2">{queue == null ? "\u00a0" : <>There are currently{" "}{queue}{" "}submissions in the queue.</>}</p>
            {!A.ready || A.user ? (
              <>
                <ListTabs plain className="my-2 w-5/6" size="lg" value={mode} onChange={(m) => setMode(m, { page: undefined, level: undefined, status: undefined, mobile: undefined })} />
                {/* AREDL: while submissions are closed this box stands where the form is */}
                {open ? <NewSubmission list={mode} levels={levels.filter((l) => !l.upcoming && !!l.platformer === (mode === "platformer"))} onSent={loadMine} /> : <Closed list={mode} />}
                <h2>Previous Submissions</h2>
                {A.user && mine && <PreviousSubmissions key={mode} list={mode} levels={levels} items={mine} queue={q} open={open} reload={loadMine} scrollElement={scroller} />}
              </>
            ) : <p className="mt-10 text-xl text-secondary-foreground">You need to be logged in to submit a record.</p>}
          </div>
        </ScrollArea>
      </div>
      <div className="w-full lg:w-5/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col py-9 px-8">
        <ScrollArea className="pr-6">
          <div className="flex justify-center items-center gap-x-2 w-fit clamp-[text-xl-3xl-clamp] border-b border-secondary-foreground pb-3 group cursor-pointer">
            <h1 className="clamp-[text-xl-3xl-clamp] leading-none"><Link to="/guidelines" search={keepList} target="_blank" className="text-white group-hover:text-primary transition-colors">Submission Guidelines</Link></h1>
            <ExternalLink height={30} width={30} className="text-white group-hover:text-primary transition-colors" onClick={() => window.open("/guidelines/", "_blank")} />
          </div>
          <div className="text-lg leading-relaxed text-justify space-y-3">
            <p className="py-2 font-semibold text-x1"></p>
            <Markdown components={{
              a: ({ href, children }) => <a href={href ?? "#"} target="_blank" rel="noreferrer" className="font-bold underline text-primary transition-colors">{children}</a>,
              ul: ({ children }) => <ul className="list-disc pl-5 space-y-2">{children}</ul>,
              h3: ({ children }) => <h3 className="text-[1.1rem] pt-0 pb-[0.2rem]">{children}</h3>,
            }}>{guidelines}</Markdown>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
