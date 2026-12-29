import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ListPlus, Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import type { Mode } from "../lib/url";
import { useStaff, useStaffSave, type StaffUser } from "../lib/staff";
import { Pager } from "../components/Picker";
import { CloseButton, Confirm, Dialog } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { UserTags } from "../components/staff/chips";
import { AddLevel, NLW_ESTIMATES, type FullLevel } from "../components/staff/Levels";
import { FilterBar, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// Levels that aren't finished yet: they are only a name in the Pending list, until they are placed (AREDL's "Add level" window, already filled in)
export const Route = createFileRoute("/staff/pending")({ component: PendingPage });
type Soon = { name: string; verifier: string; note: string; estimate: string };
const DEF: { name_filter: string | null } = { name_filter: null };

function PendingPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]">
          <h1 className="text-secondary-foreground">Pending levels</h1>
          <p className="text-secondary-light">Levels that are not finished yet and don&apos;t have a level ID. They are shown in the Pending list without a page of their own. Once a level is verified, place it on the list from here.</p>
          <Pending />
        </ScrollArea>
      </div>
    </main>
  );
}
function Pending() {
  const q = useStaff<{ soon: Soon[] }>("adGetSoon"), all = useStaff<{ levels: FullLevel[] }>("adGetLevels"), f = useFilters("pending-filters", DEF), F = f.filters, [creating, setCreating] = useState(false), [edit, setEdit] = useState<Soon | null>(null), [open, setOpen] = useState(false), [gone, setGone] = useState<Soon | null>(null);
  const [asking, setAsking] = useState<Soon | null>(null), [place, setPlace] = useState<{ level: Soon; list: Mode } | null>(null), [placing, setPlacing] = useState(false);
  const found = useMemo(() => (q.data?.soon || []).filter((x) => !F.name_filter || (x.name + " " + x.verifier).toLowerCase().includes(String(F.name_filter).toLowerCase())), [q.data, F.name_filter]), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const del = useStaffSave<{ name: string; placed?: boolean }>("adSoonDel", { loading: "Deleting pending level...", error: "Failed to delete pending level: ", success: "Pending level deleted successfully" }), clear = useStaffSave<{ name: string; placed?: boolean }>("adSoonDel", { loading: "Updating the pending list...", error: "Failed to update the pending list: ", success: "Pending list updated" });
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } });
  const buttons = (x: Soon) => (
    <div className="flex items-center gap-1">
      <RowButton tip="Place on the list" icon={ListPlus} disabled={del.isPending} onClick={() => setAsking(x)} />
      <RowButton tip="Edit pending level" icon={Pencil} disabled={del.isPending} onClick={() => { setEdit(x); setOpen(true); }} />
      <RowButton tip="Delete pending level" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(x)} />
    </div>
  );
  const go = (list: Mode) => { setPlace({ level: asking!, list }); setPlacing(true); };
  return (
    <>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}><form.AppField name="name_filter">{(x) => <x.TextField label="Name" placeholder="Filter by name" />}</form.AppField></FilterBar>
      <div className="flex flex-wrap justify-between gap-y-2 py-2"><Button disabled={del.isPending} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Add pending level</Button>{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(x) => x.name} noHeadOnMobile
        columns={[{ head: "Level", cell: (x) => x.name }, { head: "Verifier", cell: (x) => (x.verifier ? <UserTags highContrast item={{ name: x.verifier }} /> : "None") }, { head: "Estimated Placement", cell: (x) => x.estimate || "-" }, { head: "Note", cell: (x) => <p className="whitespace-pre-wrap wrap-break-word">{x.note || "None"}</p> }, { head: "", cell: buttons }]}
        mobileRow={(x) => <div className="bg-background-darker p-2 space-y-1"><div className="flex items-center justify-between gap-2"><h3>{x.name}</h3>{buttons(x)}</div><p className="text-xs">Verifier: {x.verifier || "None"}</p>{x.note && <p className="text-xs text-secondary-light">{x.note}</p>}</div>} />
      <div className="py-2">{pager}</div>
      <SoonSheet open={creating} onOpenChange={setCreating} />
      <SoonSheet key={edit?.name || "none"} open={open} onOpenChange={setOpen} level={edit || undefined} />
      {gone && <Confirm title="Delete pending level" text={"Are you sure you want to delete " + gone.name + " from the pending list? This action cannot be undone."} destructive onClose={() => setGone(null)} onConfirm={() => del.mutate({ name: gone.name })} />}
      {asking && <Dialog title={"Place " + asking.name} sub="Which list does this level go on?" onClose={() => setAsking(null)} footer={<><CloseButton variant="secondary">Cancel</CloseButton><CloseButton onClick={() => go("platformer")}>Platformer</CloseButton><CloseButton onClick={() => go("classic")}>Classic</CloseButton></>}>{null}</Dialog>}
      {place && <AddLevel key={place.level.name + place.list} open={placing} onOpenChange={setPlacing} list={place.list} all={all.data?.levels || []} from={{ name: place.level.name, verifier: place.level.verifier, description: place.level.note, estimate: place.level.estimate }} onDone={(_, name) => { if (name.toLowerCase() === place.level.name.toLowerCase()) clear.mutate({ name: place.level.name, placed: true }); }} />}
    </>
  );
}
function SoonSheet({ open, onOpenChange, level: l }: SheetState & { level?: Soon }) {
  const save = useStaffSave<Record<string, unknown>>("adSoonSave", { loading: (l ? "Updating" : "Adding") + " pending level...", error: "Failed to " + (l ? "update" : "add") + " pending level: ", success: "Pending level " + (l ? "updated" : "added") + " successfully" }, () => { onOpenChange(false); if (!l) form.reset(); });
  const form = useStaffForm({
    formId: (l ? "edit" : "add") + "-pending-staff", defaultValues: { name: (l?.name || null) as string | null, verifier: (l?.verifier ? { name: l.verifier } : null) as StaffUser | null, estimate: (l?.estimate || null) as string | null, note: (l?.note || null) as string | null },
    validators: { onChange: z.object({ name: z.string({ error: "No level name provided." }).max(60, "Level names are at most 60 characters."), verifier: z.any(), estimate: z.string().nullable(), note: z.string().max(300, "The note is at most 300 characters.").nullable() }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(l ? { was: l.name } : {}), name: v.name, verifier: v.verifier?.name || "", estimate: v.estimate || "", note: v.note || "" }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={l ? "Edit pending level" : "Add pending level"} sub={l ? "Update this pending level." : "Add a level that is not finished yet to the pending list."}>
      <FieldsDisabledProvider value={save.isPending}>
        <form onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder="Level name" />}</form.AppField>
            <form.AppField name="verifier">{(x) => <x.UserField label="Verifier" labelNotes="Who is verifying it" tagOptions={{ showFullName: true }} />}</form.AppField>
            <form.AppField name="estimate">{(x) => <x.DropdownField classname="w-fit" label="NLW Tier Estimate" labelNotes="This is used to give an estimated placement for this level." options={NLW_ESTIMATES} placeholder="None" allowNull />}</form.AppField>
            <form.AppField name="note">{(x) => <x.TextAreaField classname="w-lg max-w-full" label="Note" placeholder="Note about this level" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label={l ? "Edit pending level" : "Add pending level"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
