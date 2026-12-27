import { Load } from "../components/Load";
import { ScrollView } from "../components/ui/scroll";
import { useEffect, useMemo, useState } from "react";
import { keepList, pageNo, text, useList, useUrl } from "../lib/url";
import { MenuSelect } from "../components/Menu";
import { Pager, Picker } from "../components/Picker";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ExternalLink, Info, LockKeyhole } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import clsx from "clsx";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { FieldLabel } from "../components/ui/form";
import { get, levelPrefix, type Level } from "../lib/api";
import { useAuth } from "../lib/auth";
import { LevelRow, Tabs, fmtDate, fmtTime } from "../components/aredl";
import { LoginDialog } from "../components/LoginDialog";
import { BTN_PRIMARY, BTN_SECONDARY, CloseButton, Dialog } from "../components/SettingsDialog";
import { act, toast } from "../components/Toaster";

// AREDL's record submission page: the form and your previous submissions on the left, the main rules on the right.
export const Route = createFileRoute("/submissions")({
  loader: () => get<Level[]>("/levels"),
  head: () => ({ meta: [{ title: "Record Submissions" }] }),
  component: Submissions,
});

const MODS = ["None", "Mega Hack v9", "Mega Hack v8", "Mega Hack v7", "Mega Hack v6", "QOLMod", "Eclipse", "iCreate", "Prism Menu", "GDHM", "GDH", "Other (specify in notes)"];
const FIELD = "rounded-md bg-background-light p-4 text-lg ring-offset-background hover:bg-background-semilight transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 field-sizing-content";
const SELECT = clsx(FIELD, "appearance-none pr-10 cursor-pointer text-secondary-foreground");
// AREDL's submission statuses, in its order; Timmylist's queue stages map onto them
const STATUSES: [string, string][] = [["Pending", "Pending"], ["Claimed", "Claimed"], ["UnderConsideration", "Under Consideration"], ["UnderReview", "Under Review"], ["CopyReview", "Copy Review"], ["Denied", "Denied"], ["Accepted", "Accepted"]];
const statusOf = (i: { s: string; qs?: string }) => i.s === "declined" ? "Denied" : i.s === "accepted" ? "Accepted" : i.qs === "claimed" ? "Claimed" : i.qs === "consider" ? "UnderConsideration" : i.qs === "review" ? "UnderReview" : "Pending";
const statusLabel = (i: { s: string; qs?: string }) => (STATUSES.find(([k]) => k === statusOf(i)) || ["", "Pending"])[1];

// AREDL's status colours (its row label uses bg-X-transparent border-X)
const ROW_STATUS: Record<string, string> = { Pending: "bg-pending-transparent border-pending", Claimed: "bg-claimed-transparent border-claimed", UnderConsideration: "bg-claimed-transparent border-claimed", UnderReview: "bg-purple-transparent border-purple", CopyReview: "bg-cyan-transparent border-cyan", Denied: "bg-destructive-transparent border-destructive", Accepted: "bg-confirm-transparent border-confirm" };
const PER_PAGE = 10;

type Errs = { message?: string }[] | null;
// AREDL's submission rules (submission-*.js / submissions-*.js), with its own messages
// raw footage: every platformer level, the top 400, and pending levels the staff marked
const needsRaw = (mode: "classic" | "platformer", l: Level | undefined) => mode === "platformer" || (!!l && (l.position != null ? l.position <= 400 : !!l.requires_raw_footage));
const subSchema = (mode: "classic" | "platformer", level: (id: string) => Level | undefined) => z.object({
  level: z.string().refine((v) => !!v, "No level selected."),
  video_url: z.string().refine((v) => !!v && v.length > 0, "No completion video URL provided.").pipe(z.url()),
  mobile: z.enum(["PC", "Mobile"]),
  mod_menu: z.string().refine((v) => !!v && MODS.includes(v), "No valid mod menu selected."),
  custom_copy_id: z.string().refine((v) => v === "" || /^\d+$/.test(v), "Invalid input: expected number"),
  raw_url: z.union([z.literal(""), z.url()]),
  user_notes: z.string().max(300),
  completion_time: z.number().min(0),
  list: z.string(),
}).superRefine((v, ctx) => {
  if (mode === "platformer" && !v.completion_time) ctx.addIssue({ code: "custom", path: ["completion_time"], message: "Completion time is required for platformer submissions." });
  if (!v.raw_url.trim() && needsRaw(mode, level(v.level)))
    ctx.addIssue({ code: "custom", path: ["raw_url"], message: mode === "platformer" ? "Raw footage is required for platformer submissions." : "Raw footage is required for levels in the top 400." });
});

type Queue = { total: number; raw: number; priority: number; praw?: number };
type Item = { qp?: number; pq?: number; ct?: number; id: string; lvl: number; ln?: string; v?: string; s: string; qs?: string; r?: string; ts?: number; n?: string; dev?: string; mod?: string; cid?: string; raw?: string; sts?: number; ps?: string; pr?: string; pt?: number; pst?: number; pn?: string; ed?: number; lk?: number };

// AREDL's select fields: a field that opens a menu of radio items
const SELECT_FIELD = "flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
function Select({ id, value, onChange, label, required, options, placeholder, long, errors }: { id: string; value: string; onChange: (v: string) => void; label: string; required?: boolean; options: { value: string; label: string }[]; placeholder: string; long?: boolean; errors?: Errs }) {
  return (
    <div className="flex flex-col">
      <FieldLabel htmlFor={id} label={label} required={required} errors={errors} />
      <MenuSelect id={id} value={value} onChange={onChange} options={options} placeholder={placeholder} fieldClass={SELECT_FIELD} panelClass={long ? "max-h-80 overflow-y-auto!" : undefined} />
    </div>
  );
}

// AREDL's level field: a box showing the chosen level that opens the "Select Level" window
function LevelField({ value, options, onChange, errors }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; errors?: Errs }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <div className="flex flex-col">
      <FieldLabel htmlFor="level" label="Level" required errors={errors} />
      <div id="level" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }}
        className={clsx("flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50", cur ? "text-secondary-foreground" : "text-secondary-light")}>
        <p className="text-ellipsis text-nowrap overflow-clip w-11/12">{cur ? cur.label : "Select a level"}</p>
        <ChevronDown aria-hidden="true" className="min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary" />
      </div>
      {open && <Picker title="Select Level" head="Level" value={value} items={options.map((o) => ({ key: o.value, label: o.label }))} onClose={() => setOpen(false)} onSave={(v) => { onChange(v); setOpen(false); }} />}
    </div>
  );
}

// AREDL's platformer "Completion Time" field: shows hh:mm:ss.mmm and opens the "Set completion time" window
const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const TIME_INPUT = "rounded-md p-4 text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 lg:max-w-40 bg-background-dark hover:bg-background-light";
function CompletionTime({ value, onChange, errors, disabled }: { value: number; onChange: (ms: number) => void; errors?: Errs; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState({ hours: "00", minutes: "00", seconds: "00", milliseconds: "000" });
  const show = () => { if (disabled) return; setT({ hours: pad(Math.floor(value / 3600000)), minutes: pad(Math.floor(value / 60000) % 60), seconds: pad(Math.floor(value / 1000) % 60), milliseconds: pad(value % 1000, 3) }); setOpen(true); };
  const part = (k: keyof typeof t, label: string, ph: string) => (
    <div className="flex flex-col">
      <label htmlFor={k}>{label}</label>
      <input className={TIME_INPUT} inputMode="numeric" id={k} placeholder={ph} type="text" value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value.replace(/\D/g, "").slice(0, k === "milliseconds" ? 3 : 2) })} />
    </div>
  );
  const save = () => onChange((+t.hours || 0) * 3600000 + Math.min(59, +t.minutes || 0) * 60000 + Math.min(59, +t.seconds || 0) * 1000 + Math.min(999, +t.milliseconds || 0));
  return (
    <div className="flex flex-col">
      <FieldLabel htmlFor="completion_time" label="Completion Time" required errors={errors} />
      <div id="completion_time" role="button" tabIndex={0} aria-haspopup="dialog" aria-expanded={open} onClick={show} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } }}
        aria-disabled={disabled || undefined}
        className={clsx("rounded-md bg-background-light p-4 text-lg ring-offset-background hover:cursor-pointer hover:bg-background-semilight transition-colors placeholder:text-secondary-light disabled:cursor-not-allowed disabled:opacity-50", disabled && "cursor-not-allowed! opacity-50")}>
        <p className={value ? undefined : "text-secondary-light"}>{fmtTime(value)}</p>
      </div>
      {open && (
        <Dialog title="Set completion time" width="w-max" onClose={() => setOpen(false)}
          footer={<><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton><CloseButton className={BTN_PRIMARY} onClick={save}>Save</CloseButton></>}>
          <div className="flex flex-col lg:flex-row gap-4">
            {part("hours", "Hours:", "00")}<div className="mt-auto pb-4 hidden lg:block">:</div>
            {part("minutes", "Minutes:", "00")}<div className="mt-auto pb-4 hidden lg:block">:</div>
            {part("seconds", "Seconds:", "00")}<div className="mt-auto pb-4 hidden lg:block">.</div>
            {part("milliseconds", "Milliseconds:", "000")}
          </div>
        </Dialog>
      )}
    </div>
  );
}

// the Previous Submissions level filter: AREDL's level field showing "All", opening the "Select Level" picker
function LevelFilter({ value, options, onChange }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <div className="flex flex-col">
      <label className="" htmlFor="level">Level</label>
      <div id="level" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }} className={clsx(SELECT_FIELD, !value && "text-secondary-light")}>
        <p className="text-ellipsis text-nowrap overflow-clip w-11/12">{cur ? cur.label : "All"}</p>
        <ChevronDown aria-hidden="true" className="min-h-5 min-w-5 max-h-5 max-w-5 transition-all text-primary" />
      </div>
      {open && <Picker title="Select Level" head="Level" value={value} items={[{ key: "", label: "All" }, ...options.map((o) => ({ key: o.value, label: o.label }))]} onClose={() => setOpen(false)} onSave={(v) => { onChange(v); setOpen(false); }} />}
    </div>
  );
}

const Closed = ({ list, why }: { list: "classic" | "platformer"; why: string }) => (
  <div className="m-7 p-4 bg-red-900/30 rounded-lg text-center">
    <p className="text-lg font-semibold text-red-200">{list === "classic" ? "Classic" : "Platformer"} submissions are currently closed, please try again later.</p>
    {why && <p className="mt-1 text-red-200">{why}</p>}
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
const camel = (x: string) => x.replace(/([a-z])([A-Z])/g, "$1 $2");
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
    h.push({ s: "Pending", n: you(it.n), t: it.ed || it.ts });
    if (it.ps) { const d = it.ps === "declined"; h.push({ s: d ? "Denied" : "Accepted", n: rev(it.pr), t: it.pt }); if (it.pst) h.push({ s: "Pending", n: you(it.pn), t: it.pst }); }
  } else {
    const d = it.s === "declined";
    h.push({ s: d ? "Denied" : "Accepted", n: rev(it.r), t: it.ts });
    if (it.sts) h.push({ s: "Pending", n: you(it.n), t: it.sts });
  }
  return h.filter((x) => x.t);
}
function EditSubmission({ it, queue, name, level, open, onClose, onSaved }: { it: Item; queue: Queue | null; name: string; level?: Level; open: { ok: boolean; why: string }; onClose: () => void; onSaved: () => void }) {
  const A = useAuth();
  const [v, setV] = useState(it.v || ""), [dev, setDev] = useState(it.dev || ""), [mod, setMod] = useState(it.mod || "");
  const plat = !!level?.platformer, [time, setTime] = useState(it.ct || 0);
  const [cid, setCid] = useState(it.cid || ""), [raw, setRaw] = useState(it.raw || ""), [notes, setNotes] = useState(it.n || "");
  const [busy, setBusy] = useState(false);
  const den = it.s === "declined", acc = it.s === "accepted";
  // AREDL: problems show next to the field labels (its form checks), the save itself as "Updating submission..." -> result
  const [tried, setTried] = useState(false);
  const now = { video_url: v.trim(), mobile: dev, mod_menu: mod, custom_copy_id: cid.replace(/\D/g, ""), raw_url: raw.trim(), user_notes: notes, completion_time: String(time) };
  const [start] = useState<Record<string, string>>(now);
  const chk = subSchema(plat ? "platformer" : "classic", () => level).safeParse({ level: String(it.lvl), ...now, completion_time: time, list: plat ? "platformer" : "classic" });
  // like AREDL's forms: a field shows its problems once you change it (raw footage: once you change anything), and saving is off while anything is wrong
  const fe: Record<string, { message: string }[]> = {}, dirty = Object.entries(now).some(([k, x]) => x !== start[k]);
  if (!chk.success) for (const i of chk.error.issues) { const k = String(i.path[0] ?? ""); if (tried || (k === "raw_url" && dirty) || now[k as keyof typeof now] !== start[k]) (fe[k] = fe[k] || []).push({ message: i.message }); }
  const bad = !chk.success && (tried || dirty);
  const send = async () => {
    if (!chk.success) { setTried(true); return; }
    setBusy(true);
    const j = await act({ loading: "Updating submission...", error: "Failed to update submission: ", success: "Submission updated successfully" }, () => A.call("subUpdate", { id: it.id, video: v.trim(), dev, mod, cid: cid.replace(/\D/g, ""), raw: raw.trim(), notes: notes.trim(), ...(plat ? { ct: time } : {}) }));
    setBusy(false);
    if (j.ok) { get<Level[]>("/levels").then((ls) => copyWarning(ls.find((l) => String(l.id) === String(it.lvl)), cid), () => {}); onClose(); setTimeout(onSaved, 600); }
  };
  const status = statusOf(it);
  const locked = !!it.lk || !open.ok || status === "Claimed" || status === "UnderConsideration" || status === "UnderReview";
  const withRaw = !!it.raw || status === "UnderReview";
  const devs = ["PC", "Mobile"].concat(dev && !["PC", "Mobile"].includes(dev) ? [dev] : []);
  const mods = MODS.concat(mod && !MODS.includes(mod) ? [mod] : []);
  return (
    <Dialog focusSelf title="Edit Submission" sub="View and edit details of your submission. If your submission has already been reviewed and accepted/denied, editing it will make it go back into the queue as pending. It will however retain the position it had at the time it was initially reviewed." onClose={onClose}>
      <div className="flex flex-col lg:grid lg:grid-cols-12 gap-3">
        <div className="col-span-7">
          <p className={"my-4 px-4 py-2 border-2 rounded-lg " + TAG[status].replace(/text-\S+-light\s*/, "").trim() + " text-white"}>
            {STATUS_TEXT[status] || "Unknown submission status."}
            {(status === "Pending" || status === "UnderReview") && queue && (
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
            )}
          </p>
          {!!it.lk && (
            <div className="flex items-center gap-2 text-white my-4 px-4 py-2 border-2 rounded-lg bg-destructive/30 border-destructive">
              <LockKeyhole className="size-10" />
              <p>This submission has been locked and cannot be edited. If you would like to appeal this decision, please contact us on our discord server.</p>
            </div>
          )}
          <form id="edit-submission" className="w-full flex flex-col gap-3 justify-center" onSubmit={(e) => { e.preventDefault(); if (!busy && !locked) send(); }}>
            <fieldset disabled={locked} className="contents">
            <div className="flex flex-col"><label>Level</label><div aria-disabled="true" className="flex items-center w-full max-w-full rounded-md bg-background-light p-4 text-lg ring-offset-background transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 text-secondary-foreground hover:bg-background-dark cursor-not-allowed opacity-50"><p className="text-ellipsis text-nowrap overflow-clip w-11/12">{name}</p></div></div>
            <div className="flex flex-col"><FieldLabel htmlFor="e_video" label="Completion Link" errors={fe.video_url} /><input id="e_video" type="url" disabled={locked} className={FIELD} placeholder="Video link to your completion" value={v} onChange={(e) => setV(e.target.value)} /></div>
            <div className="w-full flex flex-wrap gap-3">
              <Select id="e_dev" label="Device" value={dev} onChange={setDev} placeholder="Select a device" errors={fe.mobile} options={devs.map((d) => ({ value: d, label: d }))} />
              <Select id="e_mod" label="Mod Menu" value={mod} onChange={setMod} placeholder="Select a mod menu" errors={fe.mod_menu} options={mods.map((m) => ({ value: m, label: m }))} />
              <div className="flex flex-col"><FieldLabel htmlFor="e_cid" label="Custom ID" errors={fe.custom_copy_id} /><input id="e_cid" inputMode="numeric" disabled={locked} className={FIELD} placeholder="ID of the copy used" value={cid} onChange={(e) => setCid(e.target.value.replace(/\D/g, ""))} /></div>
              {plat && <CompletionTime value={time} onChange={setTime} errors={fe.completion_time} disabled={locked} />}
            </div>
            <div className="flex flex-col"><FieldLabel htmlFor="e_raw" label="Raw Footage" errors={fe.raw_url} /><input id="e_raw" type="url" disabled={locked} className={FIELD} placeholder="Link to your raw footage" value={raw} onChange={(e) => setRaw(e.target.value)} /></div>
            <div className="flex flex-col"><label htmlFor="e_notes">Additional Notes</label><textarea id="e_notes" maxLength={300} disabled={locked} className="flex w-full min-h-10 max-h-30 rounded-md bg-background-light hover:bg-background-semilight px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring field-sizing-content max-w-full hover:bg-background-dark" placeholder="Anything you'd like the staff to know" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            {open.ok ? <div className="flex justify-center"><button type="submit" disabled={busy || locked || bad} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 clamp-[text-lg-xl-clamp] p-4 w-1/2">Update submission</button></div> : <Closed list={plat ? "platformer" : "classic"} why={open.why} />}
            </fieldset>
          </form>
        </div>
        <div className="col-span-5 gap-4 flex flex-col">
          <h2>Submission History</h2>
          <div className="relative w-full">
            <div>
              <div className="rounded-lg border overflow-hidden">
                <div className="relative w-full overflow-auto">
                  <table className="w-full caption-bottom text-sm">
                    <thead className="[&_tr]:border-b"><tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">{["Status", "Notes", "Date"].map((h) => <th key={h} className="h-12 text-left align-middle font-medium text-muted-foreground has-[[role=checkbox]]:pr-0 clamp-[text-xs-sm-clamp] px-0.5 lg:p-2 bg-transparent hover:!bg-transparent">{h}</th>)}</tr></thead>
                    <tbody>
                      {history(it).map((h, i) => (
                        <tr key={i} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted group">
                          <td className="p-4 align-middle has-[[role=checkbox]]:pr-0 px-0.5 py-2 lg:px-2"><div className="relative z-1"><div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]"><div className={"group rounded-sm px-2 py-1 font-medium " + TAG[h.s]}><p>{camel(h.s)}</p></div></div></div></td>
                          <td className="p-4 align-middle has-[[role=checkbox]]:pr-0 px-0.5 py-2 lg:px-2"><div className="relative z-1">{h.n ? <NoteText n={h.n} /> : null}</div></td>
                          <td className="p-4 align-middle has-[[role=checkbox]]:pr-0 px-0.5 py-2 lg:px-2"><div className="relative z-1">{h.t ? new Date(h.t).toLocaleString() : ""}</div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="flex justify-center" />
          </div>
        </div>
      </div>
    </Dialog>
  );
}

// AREDL: after sending a record made on another copy of the level, it warns you if staff haven't approved that copy
function copyWarning(level: Level | undefined, raw: string) {
  const id = raw.replace(/\D/g, "");
  if (!id || !level || id === String(level.level_id)) return;
  const copy = level.custom_copies?.find((c) => String(c.id) === id);
  if (copy?.status === "Banned") { toast("The custom copy ID you provided was previously banned. Please contact our support on Discord if you believe this is a mistake. " + (copy.notes ? "Copy Description: " + copy.notes : ""), "warn"); return; }
  if (copy) return;
  toast("The custom copy ID you provided has not been approved by our staff yet. Please contact our support on Discord. (Note that this is simply a warning, your submission has been submitted successfully.)", "warn");
}

function Submissions() {
  const levels = Route.useLoaderData();
  const A = useAuth();
  const [mode, setMode] = useList();
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<number | null>(null);
  const [open, setOpen] = useState<{ ok: boolean; why: string }>({ ok: true, why: "" });
  const [mine, setMine] = useState<Item[] | null>(null);
  const [q, setQ] = useState<Queue | null>(null);
  const [edit, setEdit] = useState<Item | null>(null);
  // the filters and page of "Previous Submissions" are in the address, like AREDL
  const [fl, putFl] = useUrl("level", "", text(), true); const [fs, putFs] = useUrl("status", "", text(), true); const [mob, putFd] = useUrl<boolean | null>("mobile", null, (v) => (typeof v === "boolean" ? v : undefined), true);
  const fd = mob === null ? "" : mob ? "Mobile" : "PC";
  const setFl = (v: string) => putFl(v, { page: undefined }), setFs = (v: string) => putFs(v, { page: undefined }), setFd = (v: string) => putFd(v ? v === "Mobile" : null, { page: undefined });
  const [login, setLogin] = useState(false);
  const list = levels.filter((l) => !l.upcoming && !!l.platformer === (mode === "platformer"));
  const lv = (id: string | number) => levels.find((l) => String(l.id) === String(id));

  useEffect(() => {
    fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "subOpen" }) }).then((r) => r.json()).then((j) => j?.ok && setOpen({ ok: j.open !== false, why: j.why || "" })).catch(() => {});
  }, []);
  // AREDL: each list has its own queue
  useEffect(() => { let on = true; fetch("/api/social", { method: "POST", body: JSON.stringify({ a: "queueCount", list: mode }) }).then((r) => r.json()).then((j) => on && j?.ok && setQueue(j.n)).catch(() => {}); return () => { on = false; }; }, [mode]);
  const loadMine = () => { if (A.ready && !A.user) { setMine([]); return; } if (A.user && A.profile) A.call<{ items: Item[]; queue?: Queue }>("myRecords", {}).then((j) => { setMine(j.items || []); setQ(j.queue || null); }, () => setMine([])); };
  useEffect(loadMine, [A.ready, A.user, A.profile]);

  const byId = (id: string) => levels.find((l) => String(l.id) === id);
  const schema = useMemo(() => subSchema(mode, byId), [mode, levels]); // eslint-disable-line react-hooks/exhaustive-deps
  const EMPTY = { level: "", video_url: "", mobile: "" as "PC" | "Mobile", mod_menu: "", custom_copy_id: "", raw_url: "", user_notes: "", completion_time: 0, list: "classic" as string };
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onChange: schema },
    onSubmit: async ({ value: v }) => {
      setMsg(null);
      if (!A.user || !A.profile) { setLogin(true); return; }
      if (!open.ok) { setMsg({ t: "Submissions are closed right now." + (open.why ? " " + open.why : "") }); return; }
      setBusy(true);
      try {
        const F = await import("firebase/firestore");
        const base = { lvl: Number(v.level), user: A.profile.username, video: v.video_url.trim(), ts: Date.now(), uid: A.user.uid, by: A.profile.username };
        const full = { ...base, dev: v.mobile, mod: v.mod_menu, cid: v.custom_copy_id, raw: v.raw_url.trim(), notes: v.user_notes.slice(0, 300), ...(mode === "platformer" ? { ct: v.completion_time } : {}) };
        // same as the classic site: send the extra details, and the plain submission if the database refuses them
        // AREDL: "Submitting completion..." -> "Completion submitted successfully" (or "Failed to submit completion: …")
        const r = await act({ loading: "Submitting completion...", error: "Failed to submit completion: ", success: "Completion submitted successfully" }, async () => {
          const own = await A.call<{ banned?: boolean }>("mySet").catch(() => null);
          if (own?.banned) return { ok: false, message: "You have been banned from submitting records." };
          const put = (d: object) => F.addDoc(F.collection(A.db!, "pending"), d), { ct, ...noTime } = full as typeof full & { ct?: number };
          await put(full).catch(() => (ct ? put({ ...noTime, notes: ("Completion time: " + fmtTime(ct) + (v.user_notes ? ". " + v.user_notes : "")).slice(0, 300) }) : Promise.reject())).catch(() => put(base));
          return { ok: true };
        });
        if (r.ok) { copyWarning(lv(v.level), v.custom_copy_id); clearForm(); setTimeout(loadMine, 800); }
      } catch { setMsg({ t: "Couldn't send it. Try again later." }); }
      setBusy(false);
    },
  });
  // AREDL: after a record is sent, and when you switch lists, everything but the device and mod menu is emptied. This also checks
  // the form once, which is why "Submit Record" is greyed out until everything required is filled in.
  const clearForm = () => { (["level", "video_url", "completion_time", "custom_copy_id", "raw_url", "user_notes"] as const).forEach((k) => form.resetField(k)); form.setFieldValue("list", mode); };
  useEffect(clearForm, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const errs = (m: { isTouched: boolean; isValid: boolean; errors: unknown[] }, tried: boolean): Errs => ((tried || m.isTouched) && !m.isValid ? (m.errors as { message?: string }[]) : null);

  const [page, setPage] = useUrl("page", 1, pageNo, true);
  const shown = useMemo(() => (mine || []).filter((i) => (!fl || String(i.lvl) === fl) && (!fs || statusOf(i) === fs) && (!fd || (i.dev || "PC") === fd)), [mine, fl, fs, fd]);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  return (
    <div className="flex flex-col lg:flex-row gap-3">
      <div className="w-full lg:w-7/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl py-2">
        <ScrollView root="relative flex min-h-0 flex-col overflow-hidden h-full">
          <div className="h-full items-center flex flex-col mx-3 clamp-[pt-4-14-clamp]">
            <h1 className="text-3xl font-bold text-secondary-foreground">RECORD SUBMISSION</h1>
            <p className="text-center text-secondary-light py-2">{queue == null ? "\u00a0" : "There are currently " + queue + " submissions in the queue."}</p>
            {!A.ready || A.user ? (<>
            <div className="my-2 w-5/6"><Tabs size="lg" tabs={[{ value: "classic", label: "Classic" }, { value: "platformer", label: "Platformer" }]} value={mode} onChange={(m) => setMode(m, { page: undefined, level: undefined, status: undefined, mobile: undefined })} /></div>
            {!open.ok ? (
              // AREDL: while submissions are closed this box stands where the form is
              <Closed list={mode} why={open.why} />
            ) : (
            <form className="w-full flex flex-col gap-3 items-center justify-center p-6" noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}>
              <form.Subscribe selector={(st) => st.submissionAttempts > 0}>{(tried) => (<>
                <div className="flex w-full gap-3 justify-center flex-wrap">
                  <form.Field name="level">{(f) => (
                    <LevelField value={f.state.value} errors={errs(f.state.meta, tried)} onChange={(v) => { f.handleChange(v); }} options={list.map((l) => ({ value: String(l.id), label: levelPrefix(l) + l.name }))} />
                  )}</form.Field>
                    <form.Field name="video_url">{(f) => (
                      <div className="flex flex-col"><FieldLabel htmlFor="video_url" label="Completion Link" required errors={errs(f.state.meta, tried)} /><input id="video_url" name="video_url" type="text" className={clsx(FIELD, "max-w-md")} placeholder="Video link to your completion" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} /></div>
                    )}</form.Field>
                  <form.Field name="mobile">{(f) => (
                    <Select id="mobile" label="Device" required value={f.state.value} errors={errs(f.state.meta, tried)} onChange={(v) => { f.handleChange(v as "PC" | "Mobile"); }} placeholder="Select a device" options={[{ value: "PC", label: "PC" }, { value: "Mobile", label: "Mobile" }]} />
                  )}</form.Field>
                  <form.Field name="mod_menu">{(f) => (
                    <Select id="mod_menu" label="Mod Menu" required value={f.state.value} errors={errs(f.state.meta, tried)} onChange={(v) => { f.handleChange(v); }} placeholder="Select a mod menu" options={MODS.map((m) => ({ value: m, label: m }))} />
                  )}</form.Field>
                </div>
                <div className="w-full justify-center flex flex-wrap gap-3">
                  {mode === "platformer" && (
                    <form.Field name="completion_time">{(f) => <CompletionTime value={f.state.value} errors={errs(f.state.meta, tried)} onChange={(ms) => { f.handleChange(ms); }} />}</form.Field>
                  )}
                    <form.Field name="custom_copy_id">{(f) => (
                      <div className="flex flex-col"><FieldLabel htmlFor="custom_copy_id" label="Custom ID" errors={errs(f.state.meta, tried)} /><input id="custom_copy_id" name="custom_copy_id" type="text" inputMode="numeric" className={clsx(FIELD, "max-w-lg")} placeholder="ID of the level copy used" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} /></div>
                    )}</form.Field>
                    {/* AREDL: the red star appears once the chosen level needs raw footage, and the error shows right away */}
                    <form.Subscribe selector={(st) => !!st.values.level && needsRaw(mode, byId(st.values.level))}>{(need) => <form.Field name="raw_url">{(f) => (
                      <div className="flex flex-col"><FieldLabel htmlFor="raw_url" label="Raw Footage" required={need} errors={errs(f.state.meta, true)} /><input id="raw_url" name="raw_url" type="text" className={clsx(FIELD, "max-w-md")} placeholder="Link to your raw footage" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} /></div>
                    )}</form.Field>}</form.Subscribe>
                    <form.Field name="user_notes">{(f) => (
                      <div className="flex flex-col"><FieldLabel htmlFor="user_notes" label="Additional Notes" errors={errs(f.state.meta, tried)} /><input id="user_notes" name="user_notes" type="text" maxLength={300} className={clsx(FIELD, "max-w-lg")} placeholder="Anything you'd like the staff to know" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} /></div>
                    )}</form.Field>
                </div>
              </>)}</form.Subscribe>
              <p className="text-center text-secondary-foreground">By submitting this record, you acknowledge that it follows the <Link to="/guidelines" search={keepList} className="text-primary font-bold hover:underline transition-colors">submission guidelines</Link>.</p>
              {msg && <p className={clsx("text-center", msg.ok ? "text-confirm-light" : "text-destructive-light")} role="status">{msg.t}</p>}
              <form.Subscribe selector={(st) => st.canSubmit}>{(can) => <button type="submit" disabled={!can || busy} className="cursor-pointer items-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg bg-primary text-primary-foreground hover:bg-accent h-10 flex justify-center disabled:cursor-not-allowed clamp-[text-sm-2xl-clamp] p-6 w-1/2"><p>{!A.user ? "Log in to submit" : busy ? "Sending..." : "Submit Record"}</p></button>}</form.Subscribe>
            </form>
            )}
            <h2>Previous Submissions</h2>
            {/* AREDL: the heading sits straight in the centred column */}
              {!A.user ? (
                <p className="text-secondary-light p-2">Log in to see your submissions.</p>
              ) : (
                <div className="w-full mt-1">
                  <div className="flex p-2 flex-col gap-2 items-start lg:flex-row lg:justify-between lg:items-end">
                    {/* AREDL: Level opens the level picker, then Device and Status menus */}
                    <div className="flex gap-2 ">
                      <LevelFilter value={fl} onChange={setFl} options={levels.filter((l) => !l.upcoming).map((l) => ({ value: String(l.id), label: levelPrefix(l) + l.name }))} />
                      <Select id="mobile" label="Device" value={fd} onChange={setFd} placeholder="All" options={[{ value: "", label: "All" }, { value: "PC", label: "PC" }, { value: "Mobile", label: "Mobile" }]} />
                      <Select id="status" label="Status" value={fs} onChange={setFs} placeholder="All" options={[{ value: "", label: "All" }, ...STATUSES.map(([value, label]) => ({ value, label }))]} />
                    </div>
                    <Pager page={page} pages={pages} setPage={setPage} />
                  </div>
                  <div className="flex h-full min-h-0 w-full flex-col">
                    <div className="min-h-0 flex-1 w-full">
                      {mine == null ? <div className="flex items-center justify-center min-h-[30vh] w-full"><Load /></div> : shown.length ? shown.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((i) => { const l = lv(i.lvl); const st = statusOf(i); return (
                        <LevelRow key={i.id} id={i.lvl} position={l?.position ?? null} name={l?.name || i.ln || "A level that is no longer on the list"} sub="" thumb={l?.thumbnail}
                          label={"Open your submission for " + (l?.name || i.ln || "this level")} onClick={() => setEdit(i)}
                          extra={<>
                            {/* AREDL: the status label and when it last changed */}
                            <div className={clsx("clamp-[px-1-4-clamp] py-1 backdrop-brightness-50 text-shadow-3 uppercase w-fit clamp-[text-2xs-lg-clamp] rounded-lg font-semibold", ROW_STATUS[st], "text-secondary-foreground saturate-250 brightness-100 border")}><p className="text-shadow-3">{statusLabel(i)}</p></div>
                            <div className="flex flex-col justify-center clamp-[px-0-2-clamp] text-right clamp-[text-2xs-xl-clamp] font-medium text-shadow-3"><p className="clamp-[text-2xs-base-clamp] font-thin text-shadow-3 text-nowrap">Last updated on:</p>{i.ts ? fmtDate(new Date(i.ts).toISOString()) : ""}</div>
                          </>} />
                      ); }) : <p className="mt-5 text-center text-secondary-light text-lg font-medium">No submissions found.</p>}
                    </div>
                  </div>
                  <div className="p-2"><Pager page={page} pages={pages} setPage={setPage} /></div>
                </div>
              )}
            </>) : (
              // AREDL: logged out, the form and your submissions are replaced by this line
              <p className="mt-10 text-xl text-secondary-foreground">You need to be logged in to submit a record.</p>
            )}
          </div>
        </ScrollView>
      </div>
      <div className="w-full lg:w-5/12 lg:h-[calc(100vh-150px)] bg-background-dark rounded-xl flex flex-col py-9 px-8">
        <div className="relative flex min-h-0 flex-col overflow-hidden pr-6">
        <ScrollView className="min-h-0 flex-1 px-3 w-full">
          <div className="flex justify-center items-center gap-x-2 w-fit clamp-[text-xl-3xl-clamp] border-b border-secondary-foreground pb-3 group cursor-pointer">
            <h1 className="clamp-[text-xl-3xl-clamp] leading-none"><Link to="/guidelines" search={keepList} className="text-white group-hover:text-primary transition-colors">Submission Guidelines</Link></h1>
            <ExternalLink size={30} className="text-white group-hover:text-primary transition-colors" />
          </div>
          <div className="text-lg leading-relaxed text-justify space-y-3">
            <p className="py-2 font-semibold text-x1"></p>
            <h3 className="text-[1.1rem] pt-0 pb-[0.2rem]">We <strong>highly</strong> recommend you <a href="/guidelines/" target="_blank" rel="noreferrer" className="font-bold underline text-primary transition-colors">read the full guidelines here</a>, but these are the main things you need to know.</h3>
            <ul className="list-disc pl-5 space-y-2">
              <li>Your completion video must show the whole run, from the start of the attempt to 100%.</li>
              <li>Upload the video to YouTube or another video site, and keep it online after your record is accepted.</li>
              <li>Your record must be on the official copy of the level, using the level ID shown on the list.</li>
              <li>Your record must show the end screen with the attempt count.</li>
              <li>Hacks such as noclip, speedhack, macros or bots are not allowed.</li>
              <li>You may not use skips that make a section of the level significantly easier.</li>
              <li>You get a notification when the list team accepts or declines your record.</li>
            </ul>
          </div>
        </ScrollView>
        </div>
      </div>
      {login && <LoginDialog onClose={() => setLogin(false)} />}
      {edit && <EditSubmission it={edit} queue={q} level={lv(edit.lvl)} open={open} name={lv(edit.lvl)?.name || edit.ln || "A level that is no longer on the list"} onClose={() => setEdit(null)} onSaved={loadMine} />}
    </div>
  );
}
