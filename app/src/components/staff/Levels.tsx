// AREDL's windows for a level: "Add level", "Edit level", "Move level" (with the preview), "Other IDs", "Notes" and "Updates".
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRightToLine, ImageUp, Info, Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { cn } from "../../lib/cn";
import type { Mode } from "../../lib/url";
import { day, useScope, useStaff, useStaffSave, type LevelTag, type StaffUser } from "../../lib/staff";
import { Load } from "../Load";
import { Box, Confirm, Dialog } from "../SettingsDialog";
import { toast } from "../Toaster";
import { FieldsDisabledProvider, submits } from "../useAppForm";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll";
import { DataTable } from "../ui/table";
import { CopyTag, UserTags, words } from "./chips";
import { useStaffForm } from "./form";
import { RowButton, listParam } from "./parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "./Sheet";

export type Status = "MainList" | "Legacy" | "Pending" | "Removed";
export type LevelCopy = { id: number; types: string[]; notes: string; by: string; status: "Allowed" | "Banned"; published: boolean };
/** a level with everything the staff can change */
export type FullLevel = {
  id: number; key: string; name: string; status: Status; position: number | null; platformer: boolean; description: string; level_id: number | null; verifier: string; publisher: string; creators: string[]; tags: string[]; song: number | null; song_name: string;
  requires_raw_footage: boolean; nlw_tier: string; nlw_tier_estimate: string; edel: number | null; edel_pending: boolean; gddl: number | null; copies: LevelCopy[]; records: number; /** for a removed one */ gone_at?: number; gone_by?: string;
};
export const NLW = ["Merciless", "Excruciating", "Inexorable", "Catastrophic", "Terrifying", "Relentless", "Remorseless", "Extreme", "Insane", "Very Hard", "Hard", "Medium", "Easy", "Beginner", "Fuck"], NLW_ESTIMATES = ["Top 75", "Top 150", ...NLW, "2P", "Unknown"];
const today = () => { const d = new Date(); return d.getMonth() + 1 + "/" + d.getDate() + "/" + d.getFullYear(); };
const person = (n: string): StaffUser | null => (n ? { name: n } : null), FULL = { showFullName: true }, HIGH = { highContrast: true, showFullName: true };

/** the ranked levels of a list, in order */
export const ranked = (all: FullLevel[], platformer: boolean) => all.filter((l) => l.status === "MainList" && l.platformer === platformer);
type Near = { name: string; position: number; status?: Status } | null;
const PreviewRow = ({ l }: { l: NonNullable<Near> }) => (
  <div className="p-1.5 rounded-md my-0.5 flex w-full items-center transition-colors cursor-pointer bg-background-light hover:bg-secondary-light focus:bg-primary focus:text-primary-foreground outline-none">
    <p className="w-30 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{(l.status ?? "MainList") === "MainList" ? "#" + l.position : "- (#" + l.position + ")"}</p>
    <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate">{l.name}</p>
  </div>
);
/** AREDL's preview of where a level is going to be, between its new neighbours */
function Preview({ above, middle, below }: { above: Near; middle: NonNullable<Near>; below: Near }) {
  return (
    <div className="w-2/3 flex flex-col items-center gap-1 mx-auto">
      {above && <PreviewRow l={above} />}
      <div className="flex items-center w-full gap-1"><ArrowRightToLine className="text-primary shrink-0" /><PreviewRow l={middle} /></div>
      {below && <PreviewRow l={below} />}
    </div>
  );
}
const around = (main: FullLevel[], p: number) => ({ above: main[p - 2] ? { name: main[p - 2].name, position: p - 1 } : null, below: main[p - 1] ? { name: main[p - 1].name, position: p + 1 } : null });

/** a level's picture, made small enough to be saved: a JPEG of at most 900 pixels wide */
const thumb = (file: File) => new Promise<string>((ok, no) => {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const w = Math.min(900, im.width), h = Math.round((im.height * w) / im.width), c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")!.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.6)); };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error("Couldn't read that image")); }; im.src = url;
});
function Thumbnail({ value, now, onChange }: { value: string | null; now?: string | null; onChange: (v: string | null) => void }) {
  const file = useRef<HTMLInputElement>(null), pic = value || now;
  return (
    <div className="flex flex-col">
      <label>Thumbnail</label>
      <div className="flex items-center gap-3 py-2">
        {pic ? <img src={pic} alt="" className="w-40 aspect-video object-cover rounded-md" /> : <div className="w-40 aspect-video rounded-md bg-background-light" />}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) thumb(f).then(onChange, (x: Error) => toast(x.message, true)); }} />
        <Button type="button" variant="outline" onClick={() => file.current?.click()}><ImageUp className="w-4 h-4 mr-2" /> Upload</Button>
        {value && <Button type="button" variant="ghost" onClick={() => onChange(null)}>Undo</Button>}
      </div>
    </div>
  );
}

type Values = {
  name: string | null; description: string | null; level_id: number | null; publisher: StaffUser | null; verifier: StaffUser | null; creators: StaffUser[] | null; tags: LevelTag[] | null; song: number | null; song_name: string | null;
  requires_raw_footage: boolean; nlw_tier_estimate: string | null; nlw_tier: string | null; edel: number | null; edel_pending: boolean; gddl: number | null; picture: string | null;
};
const start = (l?: FullLevel | null, from?: { name?: string; verifier?: string; description?: string; estimate?: string }): Values => ({
  name: l?.name || from?.name || null, description: l?.description || from?.description || null, level_id: l?.level_id ?? null, publisher: person(l?.publisher || ""), verifier: person(l?.verifier || from?.verifier || ""), creators: (l?.creators || []).map((name) => ({ name })), tags: (l?.tags || []).map((name) => ({ name, description: "", category: "" })),
  song: l?.song ?? null, song_name: l?.song_name || null, requires_raw_footage: !!l?.requires_raw_footage, nlw_tier_estimate: l?.nlw_tier_estimate || from?.estimate || null, nlw_tier: l?.nlw_tier || null, edel: l?.edel ?? null, edel_pending: !!l?.edel_pending, gddl: l?.gddl ?? null, picture: null,
});
/** what is sent to the server */
const send = (v: Values) => ({ name: v.name || "", description: v.description || "", level_id: v.level_id, publisher: v.publisher?.name || "", verifier: v.verifier?.name || "", creators: (v.creators || []).map((u) => u.name), song: v.song, song_name: v.song_name || "", requires_raw_footage: v.requires_raw_footage, nlw_tier_estimate: v.nlw_tier_estimate || "", nlw_tier: v.nlw_tier || "", edel: v.edel, edel_pending: v.edel_pending, gddl: v.gddl, ...(v.picture ? { picture: v.picture } : {}) });
const FIELDS = {
  name: z.string({ error: "No level name provided." }).max(60, "Level names are at most 60 characters."), description: z.string().max(1000, "The description is at most 1000 characters.").nullable(), level_id: z.number().positive("The level ID must be a number.").nullable(), publisher: z.any(), verifier: z.custom((u) => !!u, "No verifier selected."), creators: z.any(), tags: z.any(), song: z.number().nullable(), song_name: z.string().max(60).nullable(),
  requires_raw_footage: z.boolean(), nlw_tier_estimate: z.string().nullable(), nlw_tier: z.string().nullable(), edel: z.number().min(0).max(100, "The enjoyment is between 0 and 100.").nullable(), edel_pending: z.boolean(), gddl: z.number().min(0).max(100).nullable(), picture: z.any(),
};

// ---------- Edit level ----------
export function EditLevel({ level, thumbnail, onClose }: { level: FullLevel | null; thumbnail?: string | null; onClose: (id?: number) => void }) {
  const [last, setLast] = useState(level); useEffect(() => { if (level) setLast(level); }, [level]); const l = level || last;
  return <Sheet open={!!level} onOpenChange={(v) => { if (!v) onClose(); }} title="Edit level" sub="Update level information, creators list, tags, etc." className="overflow-y-scroll">{l && <EditForm key={l.key} level={l} thumbnail={thumbnail} onClose={onClose} />}</Sheet>;
}
function EditForm({ level: l, thumbnail, onClose }: { level: FullLevel; thumbnail?: string | null; onClose: (id?: number) => void }) {
  const { hasScope } = useScope(), full = hasScope("level_modify"), tags = hasScope("level_tags_modify"), list: Mode = l.platformer ? "platformer" : "classic", values = start(l);
  const save = useStaffSave<Record<string, unknown>, { id: number }>("adLevelSave", { loading: "Updating level...", error: "Failed to update level: ", success: "Level updated successfully" }, (r) => onClose(r.id));
  const form = useStaffForm({ formId: "edit-level-staff", defaultValues: values, validators: { onChangeAsyncDebounceMs: 500, onChange: z.object(FIELDS) as never }, onSubmit: ({ value: v }) => save.mutateAsync({ id: l.id, ...(full ? send(v) : {}), ...(tags ? { tags: (v.tags || []).map((t) => t.name) } : {}), day: today() }).catch(() => {}) });
  useEffect(() => { form.reset(values); }, [JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FieldsDisabledProvider value={save.isPending}>
      <form id="edit-level-staff" onSubmit={submits(form)}>
        <SheetFields>
          {full && (
            <>
              <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder="Level name" />}</form.AppField>
              <form.AppField name="description">{(x) => <x.TextAreaField classname="w-lg max-w-full" label="Description" placeholder="Level description" />}</form.AppField>
              <form.AppField name="level_id">{(x) => <x.NumberField label="Level ID" required placeholder="12345678" />}</form.AppField>
              <form.AppField name="publisher">{(x) => <x.UserField label="Publisher" tagOptions={FULL} />}</form.AppField>
              <form.AppField name="verifier">{(x) => <x.UserField label="Verifier" required tagOptions={FULL} />}</form.AppField>
              <form.AppField name="creators">{(x) => <x.UsersField label="Creators" tagOptions={HIGH} />}</form.AppField>
              <form.AppField name="song">{(x) => <x.NumberField label="Song ID" placeholder="Newgrounds ID" labelNotes="Leave blank for NONG" />}</form.AppField>
              <form.AppField name="song_name">{(x) => <x.TextField label="Song Name" placeholder="Name of the song" labelNotes="Only needed for songs without a Newgrounds ID" />}</form.AppField>
              {l.status === "Pending" ? <PendingFields form={form} /> : <Ratings form={form} />}
            </>
          )}
          {tags && <form.AppField name="tags">{(x) => <x.LevelTagsField label="Tags" list={list} />}</form.AppField>}
          {full && <form.AppField name="picture">{(x) => <Thumbnail value={x.state.value} now={thumbnail} onChange={x.handleChange} />}</form.AppField>}
        </SheetFields>
        <div className="rounded-xl outline-1 outline-white w-fit mx-4 p-2">
          <Info className="inline w-5 mb-1 text-secondary-foreground" /> Note<br />
          Verification(s) can be edited on the <Link to="/staff/records" search={{ ...listParam(list) as object, level: l.id } as never} className="underline text-blue-500 hover:text-blue-700" target="_blank">records page for this level</Link>.
        </div>
        <SheetFooter><form.AppForm><form.SubscribeButton label="Edit level" classname="w-11/12" /></form.AppForm></SheetFooter>
      </form>
    </FieldsDisabledProvider>
  );
}
type LevelForm = ReturnType<typeof useLevelForm>;
/** only for its type: the parts below work in both level forms */
const useLevelForm = () => useStaffForm({ defaultValues: start(), validators: { onChangeAsyncDebounceMs: 500, onChange: z.object(FIELDS) as never } });
function PendingFields({ form: f }: { form: unknown }) {
  const form = f as LevelForm;
  return (
    <>
      <form.AppField name="requires_raw_footage">{(x) => <x.CheckboxField label="Requires Raw Footage" labelNotes="For Pending levels, whether or not submitting a record should require raw footage" />}</form.AppField>
      <form.AppField name="nlw_tier_estimate">{(x) => <x.DropdownField classname="w-fit" label="NLW Tier Estimate" labelNotes="Select the estimated NLW tier for this level. This is used to give an estimated placement for pending levels that are neither placed on the Timmylist or NLW." options={NLW_ESTIMATES} placeholder="None" allowNull />}</form.AppField>
    </>
  );
}
/** the numbers AREDL reads from other lists by itself; here the staff fill them in */
function Ratings({ form: f }: { form: unknown }) {
  const form = f as LevelForm;
  return (
    <>
      <form.AppField name="nlw_tier">{(x) => <x.DropdownField classname="w-fit" label="NLW Tier" options={NLW} placeholder="None" allowNull />}</form.AppField>
      <form.AppField name="edel">{(x) => <x.NumberField label="EDEL Enjoyment" placeholder="0-100" decimalPlaces={2} />}</form.AppField>
      <form.AppField name="edel_pending">{(x) => <x.CheckboxField label="Unreliable Rating" labelNotes="Whether this enjoyment only has few ratings yet" />}</form.AppField>
      <form.AppField name="gddl">{(x) => <x.NumberField label="GDDL Tier" placeholder="1-39" decimalPlaces={2} />}</form.AppField>
    </>
  );
}

// ---------- Add level ----------
export function AddLevel({ open, onOpenChange, list, all, from, onDone }: SheetState & { list: Mode; all: FullLevel[]; /** a level of the pending list that is placed now */ from?: { name?: string; verifier?: string; description?: string; estimate?: string }; onDone?: (id: number, name: string) => void }) {
  const values = { ...start(null, from), status: null as string | null, position: null as number | null, video: null as string | null, mobile: false as boolean | null, ct: null as number | null }, main = ranked(all, list === "platformer");
  const save = useStaffSave<Record<string, unknown>, { id: number }>("adLevelAdd", { loading: "Creating level...", error: "Failed to create level: ", success: "Level created successfully" }, (r, v) => { onOpenChange(false); form.reset(values); onDone?.(r.id, String(v.name)); });
  const form = useStaffForm({
    formId: "add-level-staff", defaultValues: values,
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ ...FIELDS, status: z.string({ error: "No status selected." }), position: z.number().nullable(), video: z.string().nullable(), mobile: z.any(), ct: z.number().nullable() }).superRefine((v, x) => {
      const bad = (path: string, message: string) => x.addIssue({ code: "custom", path: [path], message });
      if (v.status === "MainList" && !(v.position && v.position >= 1 && v.position <= main.length + 1)) bad("position", "Invalid position. (1-" + (main.length + 1) + " allowed)");
      if (v.status !== "Pending" && !v.level_id) bad("level_id", "No level ID provided."); if (v.status !== "Pending" && !v.video) bad("video", "No verification video provided."); if (v.video && !/^https?:\/\/\S+\.\S+/.test(v.video)) bad("video", "Enter a valid link."); if (list === "platformer" && v.video && !v.ct) bad("ct", "No completion time provided.");
    }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ list, status: v.status, position: v.position, ...send(v), tags: (v.tags || []).map((t) => t.name), verification: { video: v.video || "", mobile: !!v.mobile, ct: v.ct }, day: today() }).catch(() => {}),
  });
  useEffect(() => { if (open) form.reset(values); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add level" sub="This will add a new level to the list. Note that the verification will be created separately as a new record for the level after it has been added." className="overflow-y-scroll">
      <FieldsDisabledProvider value={save.isPending}>
        <form id="add-level-staff" onSubmit={submits(form)}>
          <h3 className="text-xl font-semibold ml-4 mt-4">Level</h3>
          <p className="text-sm text-secondary-light ml-4 mt-1">Information about the level to place.</p>
          <SheetFields>
            <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder="Level name" />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextAreaField classname="w-lg max-w-full" label="Description" placeholder="Level description" />}</form.AppField>
            <form.AppField name="status" listeners={{ onChange: ({ value }) => { if (value !== "MainList") form.setFieldValue("position", null); } }}>
              {(x) => <x.DropdownField classname="w-fit" label="Status" options={["Pending", "MainList", "Legacy"]} required labelNotes="Levels set as Pending do not have a given position yet. MainList ones must have one." placeholder="Select status" />}
            </form.AppField>
            <form.Subscribe selector={(s) => s.values.status}>{(status) => status === "MainList" && <form.AppField name="position">{(x) => <x.NumberField label="Position" required placeholder={String(main.length + 1)} />}</form.AppField>}</form.Subscribe>
            <form.Subscribe selector={(s) => [s.values.name, s.values.position, s.values.status] as const}>{([name, p, status]) => status === "MainList" && name && p && p >= 1 && p <= main.length + 1 ? <><h3 className="font-semibold w-fit mx-auto mb-2">Placement preview:</h3><Preview {...around(main, p)} middle={{ name, position: p }} /></> : null}</form.Subscribe>
            <form.Subscribe selector={(s) => s.values.status}>{(status) => status === "Pending" && <PendingFields form={form} />}</form.Subscribe>
            <form.Subscribe selector={(s) => s.values.status}>{(status) => <form.AppField name="level_id">{(x) => <x.NumberField label="Level ID" required={status !== "Pending"} placeholder="12345678" />}</form.AppField>}</form.Subscribe>
            <form.AppField name="publisher">{(x) => <x.UserField label="Publisher" tagOptions={FULL} />}</form.AppField>
            <form.AppField name="creators">{(x) => <x.UsersField tagOptions={HIGH} label="Creators" />}</form.AppField>
            <form.AppField name="tags">{(x) => <x.LevelTagsField label="Tags" list={list} />}</form.AppField>
            <form.AppField name="song">{(x) => <x.NumberField label="Song ID" placeholder="Newgrounds ID" labelNotes="Leave blank for NONG" />}</form.AppField>
            <form.AppField name="song_name">{(x) => <x.TextField label="Song Name" placeholder="Name of the song" labelNotes="Only needed for songs without a Newgrounds ID" />}</form.AppField>
            <form.AppField name="picture">{(x) => <Thumbnail value={x.state.value} onChange={x.handleChange} />}</form.AppField>
          </SheetFields>
          <h3 className="text-xl font-semibold ml-4 mt-4">Verification</h3>
          <p className="text-sm text-secondary-light ml-4 mt-1">Information about the verification for the level. This will create an accepted record for it.</p>
          <SheetFields>
            <form.AppField name="verifier">{(x) => <x.UserField label="Verifier" tagOptions={FULL} required />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.status}>{(status) => <form.AppField name="video">{(x) => <x.URLField label="Verification Video" placeholder="Video link to the verification" required={status !== "Pending"} />}</form.AppField>}</form.Subscribe>
            <form.AppField name="mobile">{(x) => <x.DropdownBooleanField placeholder="Device used for the verification" optionDisabled="PC" optionEnabled="Mobile" label="Device" required />}</form.AppField>
            {list === "platformer" && <form.AppField name="ct">{(x) => <x.CompletionTimeField label="Completion Time" />}</form.AppField>}
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Add level" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}

// ---------- Move level ----------
export function MoveLevel({ level, all, onClose }: { level: FullLevel | null; all: FullLevel[]; onClose: (gone?: boolean) => void }) {
  const [last, setLast] = useState(level); useEffect(() => { if (level) setLast(level); }, [level]); const l = level || last;
  return (
    <Sheet open={!!level} onOpenChange={(v) => { if (!v) onClose(); }} title="Move level" className="overflow-y-scroll" sub="Change this level's status or position on the list. Can be used to place pending levels, to move levels on the list or in/out of the legacy list, or to remove levels from the list. Note that moving a level to the legacy list will always move it at the top of it, and that removing a level will only hide it but not delete it.">
      {l && <MoveForm key={l.key + l.status + l.position} level={l} all={all} onClose={onClose} />}
    </Sheet>
  );
}
function MoveForm({ level: l, all, onClose }: { level: FullLevel; all: FullLevel[]; onClose: (gone?: boolean) => void }) {
  const main = ranked(all, l.platformer), others = main.filter((x) => x.id !== l.id), max = others.length + 1, values = { status: (l.status === "Legacy" || l.status === "Removed" ? "MainList" : l.status) as string | null, position: (l.status === "Legacy" || l.status === "Removed" ? max : l.position) as number | null };
  const save = useStaffSave<Record<string, unknown>>("adLevelMove", { loading: "Moving level...", error: "Failed to move level: ", success: "Level moved successfully" }, () => onClose()), hide = useStaffSave<Record<string, unknown>>("adLevelDel", { loading: "Moving level...", error: "Failed to move level: ", success: "Level moved successfully" }, () => onClose(true));
  const form = useStaffForm({
    formId: "move-level-staff", defaultValues: values,
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ status: z.string({ error: "No status selected." }), position: z.number().nullable() }).superRefine((v, x) => { if (v.status === "MainList" && !(v.position && v.position >= 1 && v.position <= max)) x.addIssue({ code: "custom", path: ["position"], message: "Invalid position. (1-" + max + " allowed)" }); if (v.status === l.status && (v.status !== "MainList" || v.position === l.position)) x.addIssue({ code: "custom", path: ["status"], message: "" }); }) as never },
    onSubmit: ({ value: v }) => (v.status === "Removed" ? hide.mutateAsync({ id: l.id, day: today() }) : save.mutateAsync({ ...(l.status === "Removed" ? { gone: l.key } : { id: l.id }), status: v.status, position: v.position, day: today() })).catch(() => {}),
  });
  return (
    <FieldsDisabledProvider value={save.isPending || hide.isPending}>
      <form id="move-level-staff" onSubmit={submits(form)}>
        <SheetFields>
          <form.Subscribe selector={(s) => s.values.status}>{(status) => status === "MainList" && <form.AppField name="position">{(x) => <x.NumberField label="New Position" required placeholder={String(max)} />}</form.AppField>}</form.Subscribe>
          <form.AppField name="status" listeners={{ onChange: ({ value }) => form.setFieldValue("position", value === "MainList" ? l.position ?? max : null) }}>
            {(x) => <x.DropdownField label="Status" classname="w-fit" options={["Pending", "MainList", "Legacy", "Removed"].filter((s) => s !== "Removed" || l.status !== "Removed")} required labelNotes="Levels set as Pending/Removed do not have a given position. MainList ones must have one." placeholder="Select status" />}
          </form.AppField>
        </SheetFields>
        <form.Subscribe selector={(s) => [s.values.status, s.values.position] as const}>{([status, p]) => status === "MainList" && p && p !== l.position && p >= 1 && p <= max ? <><h3 className="font-semibold w-fit mx-auto mb-2">Move preview:</h3><Preview {...around(others, p)} middle={{ name: l.name, position: p }} /></> : null}</form.Subscribe>
        <SheetFooter><form.AppForm><form.SubscribeButton label="Move level" classname="w-11/12" /></form.AppForm></SheetFooter>
      </form>
    </FieldsDisabledProvider>
  );
}

// ---------- Other IDs ----------
const TYPES = ["BugFix", "Ldm", "GlobedCopy", "StartPos", "Other"];
export function OtherIds({ level: l, onClose }: { level: FullLevel; onClose: () => void }) {
  const [open, setOpen] = useState(false), [edit, setEdit] = useState<LevelCopy | null>(null), [gone, setGone] = useState<LevelCopy | null>(null), del = useStaffSave<{ id: number; copy_id: number }>("adCopyDel", { loading: "Deleting ID...", error: "Failed to delete ID: ", success: "ID deleted successfully" });
  return (
    <Dialog title="Other IDs" className="w-[90vw]" headClass="pl-3" noScroll onClose={onClose} sub={'Other IDs for this level can be detailed here (Such as bugfixes, LDMs, etc...). IDs added here with the "Published" status will be publicly visible on the level page. Other statuses ("Allowed" / "Banned") can be used to specify if a specific ID has already been allowed or banned (For example, through a support thread on the discord server), and will only be visible to other reviewers.'}>
      <ScrollArea className="flex-1 min-h-0 mr-1 pr-3">
        <Button disabled={del.isPending} className="my-4" onClick={() => { setEdit(null); setOpen(true); }}><Plus /> Add ID</Button>
        <DataTable rows={l.copies} id={(c) => c.id} columns={[
          { head: "Type", cell: (c) => <div className="flex flex-wrap gap-2">{(c.types.length ? c.types : ["Unknown"]).map((t) => <CopyTag key={t} item={t} />)}</div> }, { head: "ID", cell: (c) => c.id }, { head: "Description", cell: (c) => c.notes || "N/A" }, { head: "Added by", cell: (c) => (c.by ? <UserTags showFullName highContrast item={{ name: c.by }} /> : "N/A") }, { head: "Status", cell: (c) => <CopyTag item={c.status} /> },
          { head: "Published", cell: (c) => <Box disabled={del.isPending} on={c.published} label="Published" className="cursor-default" /> },
          { head: "", cell: (c) => <div className="flex items-center gap-1"><RowButton tip="Edit Custom Copy" icon={Pencil} disabled={del.isPending} onClick={() => { setEdit(c); setOpen(true); }} /><RowButton tip="Delete Custom Copy" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(c)} /></div> },
        ]} />
      </ScrollArea>
      {gone && <Confirm title="Delete ID" text="Are you sure you want to delete this ID? This action cannot be undone." onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: l.id, copy_id: gone.id })} />}
      <CopySheet key={(edit?.id || "new") + String(open)} level={l} copy={edit} open={open} onOpenChange={setOpen} />
    </Dialog>
  );
}
function CopySheet({ level: l, copy: c, open, onOpenChange }: SheetState & { level: FullLevel; copy: LevelCopy | null }) {
  const save = useStaffSave<Record<string, unknown>>("adCopySave", { loading: (c ? "Updating" : "Creating") + " ID...", error: "Failed to " + (c ? "update" : "create") + " ID: ", success: "ID " + (c ? "updated" : "created") + " successfully" }, () => onOpenChange(false));
  const form = useStaffForm({
    formId: c ? "edit-ldm-staff" : "add-ldm-staff", defaultValues: { id_types: (c?.types || null) as string[] | null, copy_id: (c?.id ?? null) as number | null, status: (c?.status || null) as string | null, published: c?.published || false, description: (c?.notes || null) as string | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ id_types: z.array(z.string(), { error: "No type selected." }).min(1, "No type selected."), copy_id: z.number({ error: "No ID provided." }).positive(), status: z.string({ error: "No status selected." }), published: z.boolean(), description: z.string().max(140, "Notes are at most 140 characters.").nullable() }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ id: l.id, ...(c ? { was: c.id } : {}), copy_id: v.copy_id, types: v.id_types, status: v.status, published: v.published, description: v.description || "" }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={c ? "Edit ID" : "Create ID"} sub={c ? "Update this custom copy ID's details." : "Register a new custom copy ID for this level."} className="overflow-y-scroll">
      <FieldsDisabledProvider value={save.isPending}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="id_types">{(x) => <x.DropdownMultipleField options={TYPES} optionsDisplay={TYPES.map(words)} label="ID Type(s)" required placeholder="Select ID Type(s)" />}</form.AppField>
            <form.AppField name="copy_id">{(x) => <x.NumberField label="ID" placeholder="ID of the copy in game" required />}</form.AppField>
            <form.AppField name="status">{(x) => <x.DropdownField options={["Allowed", "Banned"]} label="Status" required placeholder="Select Status" />}</form.AppField>
            <form.AppField name="published">{(x) => <x.CheckboxField label="Published" labelNotes="Whether or not to publicly show this ID on the website" />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextField label="Description" placeholder="Notes about this copy" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label={c ? "Edit ID" : "Create ID"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}

// ---------- Notes and Updates ----------
type Entry = { id: string; t?: string; k?: string; d?: string; x: string; bn?: string; at?: number };
export type LevelInfo = { updates: Entry[]; notes: Entry[] };
const NOTE = { reviewer: "ReviewerNotes", public: "PublicNotes", other: "Other" } as Record<string, string>, UPDATE = { buff: "Buff", nerf: "Nerf", balance: "Balance", bugfix: "BugFix", other: "Other" } as Record<string, string>;
const date = (d?: string) => (d ? new Date(d + "T00:00:00").toLocaleDateString() : "N/A");
type OfLevel = { level: Pick<FullLevel, "id"> };
export const useInfo = (l: Pick<FullLevel, "id"> | null, on: boolean) => useStaff<LevelInfo>("adGetInfo", { id: l?.id }, on && !!l);
/** "Level Notes" or "Level Updates" on the level's page: a table and a pencil that opens the window */
export function InfoTable({ level: l, what, info }: OfLevel & { what: "note" | "update"; info?: LevelInfo }) {
  const up = what === "update", [open, setOpen] = useState(false), rows = up ? info?.updates : info?.notes, type = (e: Entry) => (up ? UPDATE[e.t || "other"] : NOTE[e.k || "other"]) || "Other";
  const when = { head: "Date", cell: (e: Entry) => (up || e.d ? date(e.d) : day(e.at)) }, kind = { head: "Type", cell: type }, note = { head: up ? "Changelog / Notes" : "Note", cell: (e: Entry) => <p className="whitespace-pre-wrap wrap-break-word">{e.x}</p> };
  return (
    <div className="mt-6 mr-4 ml-2 text-left">
      <div className="flex mb-2"><h2 className="transition-colors text-3xl font-medium px-0.5 hover:text-secondary-light">{up ? "Level Updates" : "Level Notes"}</h2><Pencil role="button" tabIndex={0} aria-label={up ? "Edit updates" : "Edit notes"} className="size-6 ml-auto hover:text-secondary-light transition-colors cursor-pointer" onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(true); }} /></div>
      {!rows ? <div className="p-4"><Load /></div> : rows.length === 0 ? "This level does not have any " + (up ? "updates." : "notes.") : <DataTable rows={rows} id={(e) => e.id} className={{ head: "clamp-[text-xs-sm-clamp] px-0.5 lg:p-2 bg-transparent hover:!bg-transparent", cell: "px-0.5 py-2 lg:px-2" }} rowClass={() => "bg-transparent hover:!bg-transparent"} columns={[when, kind, note]} />}
      {open && <InfoDialog level={l} up={up} rows={rows || []} cols={up ? [kind, note, when] : [kind, note, { head: "Added by", cell: (e: Entry) => (e.bn ? <UserTags showFullName highContrast item={{ name: e.bn }} /> : "N/A") }, when]} onClose={() => setOpen(false)} />}
    </div>
  );
}
function InfoDialog({ level: l, up, rows, cols, onClose }: OfLevel & { up: boolean; rows: Entry[]; cols: { head: string; cell: (e: Entry) => React.ReactNode }[]; onClose: () => void }) {
  const N = up ? "Update" : "Note", what = up ? "update" : "note", [open, setOpen] = useState(false), [edit, setEdit] = useState<Entry | null>(null), [gone, setGone] = useState<Entry | null>(null), del = useStaffSave<Record<string, unknown>>("adInfoDel", { loading: "Deleting " + what + "...", error: "Failed to delete " + what + ": ", success: N + " deleted successfully" });
  return (
    <Dialog title={up ? "Updates" : "Notes"} className="w-[90vw]" headClass="pl-3" noScroll onClose={onClose} sub={up ? "Updates that this level has received. They are shown on the level's records page, where they separate the records from before and after the update by its date. The changelog can say what was changed, or what kind of update it is when it doesn't entirely fit one of the types." : "Notes for this level. Notes can be used to provide additional information about the level for reviewers to see on the submissions review page, as well as public notes."}>
      <ScrollArea className="flex-1 min-h-0 mr-1 pr-3">
        <Button disabled={del.isPending} className="my-4" onClick={() => { setEdit(null); setOpen(true); }}><Plus /> Add {N}</Button>
        <DataTable rows={rows} id={(e) => e.id} columns={[...cols, { head: "", cell: (e: Entry) => <div className="flex items-center gap-1"><RowButton tip={"Edit " + N} icon={Pencil} disabled={del.isPending} onClick={() => { setEdit(e); setOpen(true); }} /><RowButton tip={"Delete " + N} icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(e)} /></div> }]} />
      </ScrollArea>
      {gone && <Confirm title={"Delete " + N} text={"Are you sure you want to delete this " + what + "? This action cannot be undone."} onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: l.id, what, one: gone.id })} />}
      <InfoSheet key={(edit?.id || "new") + String(open)} level={l} up={up} entry={edit} open={open} onOpenChange={setOpen} />
    </Dialog>
  );
}
function InfoSheet({ level: l, up, entry: e, open, onOpenChange }: SheetState & OfLevel & { up: boolean; entry: Entry | null }) {
  const N = up ? "Update" : "Note", what = up ? "update" : "note", names = up ? UPDATE : NOTE, keys = Object.keys(names), verb = e ? "Updating " : up ? "Adding " : "Creating ";
  const save = useStaffSave<Record<string, unknown>>("adInfoSave", { loading: verb + what + "...", error: "Failed to " + (e ? "update" : up ? "add" : "create") + " " + what + ": ", success: N + (e ? " updated" : up ? " added" : " created") + " successfully" }, () => onOpenChange(false));
  const form = useStaffForm({
    formId: (e ? "edit-" : "add-") + what + "-staff", defaultValues: { type: (e ? (up ? e.t : e.k) || "other" : null) as string | null, date: (e?.d || null) as string | null, text: (e?.x || null) as string | null },
    validators: { onChange: z.object({ type: z.string({ error: "No type selected." }), date: up ? z.string({ error: "No date selected." }) : z.string().nullable(), text: up ? z.string().max(600).nullable() : z.string({ error: "No note provided." }).max(600, "At most 600 characters.") }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ id: l.id, what, ...(e ? { one: e.id } : {}), type: v.type, date: v.date || "", text: v.text || "" }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} className="overflow-y-scroll" title={(e ? "Edit " : up ? "Add " : "Create ") + N} sub={e ? "Update this " + what + "'s content and timestamp." : up ? "Add a new update to this level. This will be displayed on the level's records page." : "Add a new note for this level. Reviewer and other notes will only be visible to staff on the submissions review page."}>
      <FieldsDisabledProvider value={save.isPending}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="type">{(x) => <x.DropdownField options={keys} optionsDisplay={keys.map((k) => names[k])} label={N + " Type"} required placeholder={"Select " + N + " Type"} />}</form.AppField>
            <form.AppField name="date">{(x) => <x.DateField label="Timestamp" required={up} labelNotes={up ? "The time at which this update was released. This will be used to separate records before/after it." : "The time at which the note should take effect"} />}</form.AppField>
            <form.AppField name="text">{(x) => <x.TextAreaField label={up ? "Changelog / Notes" : "Note"} classname={cn("w-lg max-w-full")} placeholder={up ? "Additional information about this update, what it changed, etc.." : "Content of the note"} />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label={(e ? "Edit " : up ? "Add " : "Create ") + N} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
