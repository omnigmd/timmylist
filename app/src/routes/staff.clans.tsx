import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LogOut, Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { useUrl, text } from "../lib/url";
import { day, useStaff, useStaffSave, type StaffUser } from "../lib/staff";
import { Avatar } from "../components/Avatar";
import { Pager } from "../components/Picker";
import { Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";
import { DataTable } from "../components/ui/table";

// AREDL's Clans page. Its staff windows of a clan's page ("Edit Clan", "Add Clan Member", "Edit Clan Member") open from here.
export const Route = createFileRoute("/staff/clans")({ component: ClansPage });
type Member = { name: string; role: number; joined: number };
type Clan = { id: string; tag: string; name: string; description: string; created_at: number; members: Member[] };
const DEF: { name_filter: string | null } = { name_filter: null };
export const CLAN_ROLES = ["Member", "Vice-Leader", "Leader"];

function ClansPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]"><h1 className="text-secondary-foreground">Clans</h1><Clans /></ScrollArea>
      </div>
    </main>
  );
}
function Clans() {
  const q = useStaff<{ clans: Clan[] }>("adGetClans"), f = useFilters("clans-filters", DEF), F = f.filters, [creating, setCreating] = useState(false), [edit, setEdit] = useUrl<string | null>("edit", null, text(60));
  const found = useMemo(() => (q.data?.clans || []).filter((c) => !F.name_filter || (c.tag + " " + c.name).toLowerCase().includes(String(F.name_filter).toLowerCase())), [q.data, F.name_filter]), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } }), one = q.data?.clans.find((c) => c.id === edit);
  return (
    <>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}><form.AppField name="name_filter">{(x) => <x.TextField label="Name" placeholder="Filter by name" />}</form.AppField></FilterBar>
      <div className="flex flex-col gap-2 lg:gap-0 lg:flex-row lg:justify-between py-2"><Button onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create clan</Button>{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(c) => c.id} onRow={(c) => setEdit(c.id)} noHeadOnMobile
        columns={[
          { head: "Tag", cell: (c) => "[" + c.tag + "]" },
          { head: "Name", cell: (c) => c.name },
          { head: "Description", cell: (c) => c.description },
          { head: "Members", cell: (c) => c.members.length },
          { head: "Created on", cell: (c) => day(c.created_at) },
          { head: "", cell: (c) => <div className="flex items-center gap-1"><RowButton tip="Edit clan" icon={Pencil} onClick={() => setEdit(c.id)} /><NewTabButton to={{ to: "/profile/clan/$tag", params: { tag: c.tag } }} /></div> },
        ]}
        mobileRow={(c) => (
          <div className="bg-background-darker p-2 space-y-1"><h3>{"[" + c.tag + "] " + c.name}</h3><p className="text-xs">{c.description}</p><p className="text-right text-secondary-light text-xs">Created on {day(c.created_at)}</p></div>
        )} />
      <div className="py-2">{pager}</div>
      <NewClan open={creating} onOpenChange={setCreating} />
      <EditClan clan={one} open={!!one} onOpenChange={(v) => { if (!v) setEdit(null); }} />
    </>
  );
}

const schema = z.object({ name: z.string({ error: "No clan name provided." }).max(100, "The clan name must be at most 100 characters."), tag: z.string({ error: "No clan tag provided." }).max(5, "The clan tag must be at most 5 characters."), description: z.string().max(300, "The clan description must be at most 300 characters.").nullable() });
const useSaveClan = (word: "create" | "update", done: () => void) => useStaffSave<Record<string, unknown>>("adClanSave", { loading: (word === "create" ? "Creating" : "Updating") + " clan...", success: "Clan " + word + "d successfully!", error: "Failed to " + word + " clan: " }, done);
function NewClan({ open, onOpenChange }: SheetState) {
  const save = useSaveClan("create", () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({ formId: "new-clan-staff", defaultValues: { name: null as string | null, tag: null as string | null, description: null as string | null }, validators: { onChangeAsyncDebounceMs: 500, onChange: schema as never }, onSubmit: ({ value }) => save.mutateAsync({ ...value, description: value.description || "" }).catch(() => {}) });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New clan" sub={'This will create a new "placeholder" clan without any members.'}>
      <FieldsDisabledProvider value={save.isPending}>
        <form id="new-clan-staff" onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="name">{(x) => <x.TextField label="Full Name" required placeholder="Full clan name" />}</form.AppField>
            <form.AppField name="tag">{(x) => <x.TextField label="Tag" required placeholder="Clan tag" />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextAreaField label="Description" placeholder="Clan description" />}</form.AppField>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Create clan" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
function EditClan({ clan, open, onOpenChange }: SheetState & { clan?: Clan }) {
  const [last, setLast] = useState(clan), c = clan || last; useEffect(() => { if (clan) setLast(clan); }, [clan]);
  return <Sheet open={open} onOpenChange={onOpenChange} title="Edit Clan" sub="Update clan details or remove the clan." className="overflow-y-scroll">{c && <ClanForm key={c.id} clan={c} close={() => onOpenChange(false)} />}</Sheet>;
}
function ClanForm({ clan: c, close }: { clan: Clan; close: () => void }) {
  const save = useSaveClan("update", () => {}), del = useStaffSave<{ id: string }>("adClanDel", { loading: "Deleting clan...", success: "Clan deleted successfully!", error: "Failed to delete clan: " }, close), busy = save.isPending || del.isPending;
  const [asking, setAsking] = useState(false), [adding, setAdding] = useState(false), [member, setMember] = useState<Member | null>(null), values = { name: c.name as string | null, tag: c.tag as string | null, description: (c.description || null) as string | null };
  const form = useStaffForm({ formId: "edit-clan-staff", defaultValues: values, validators: { onChangeAsyncDebounceMs: 500, onChange: schema as never }, onSubmit: ({ value }) => save.mutateAsync({ id: c.id, ...value, description: value.description || "" }).catch(() => {}) });
  useEffect(() => { form.reset(values); }, [JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FieldsDisabledProvider value={busy}>
      <form id="edit-clan-staff" onSubmit={submits(form)}>
        <SheetFields>
          <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder="Clan name" />}</form.AppField>
          <form.AppField name="description">{(x) => <x.TextAreaField classname="w-lg max-w-full" label="Description" placeholder="Clan description" />}</form.AppField>
          <form.AppField name="tag">{(x) => <x.TextField label="Tag" required placeholder="Clan tag" />}</form.AppField>
        </SheetFields>
        <SheetFooter>
          <div className="w-full flex gap-2">
            <form.AppForm><form.SubscribeButton label="Edit clan" classname="w-2/3" /></form.AppForm>
            <Button disabled={busy} variant="destructive" type="button" className="w-1/3" onClick={() => setAsking(true)}><Trash /> Delete clan</Button>
          </div>
        </SheetFooter>
      </form>
      <div className="px-6 pb-6">
        <Separator className="my-4" />
        <div className="flex items-center justify-between mb-2"><h2>Members ({c.members.length})</h2><Button type="button" onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-2" /> Add member</Button></div>
        <div className="flex flex-col gap-1">
          {c.members.map((m) => (
            <div key={m.name} className="flex items-center gap-2 rounded-xl bg-background-dark px-3 py-2">
              <Avatar name={m.name} className="size-9 mr-1" />
              <div className="min-w-0 flex-1"><p className="truncate">{m.name}</p><p className="text-xs text-secondary-light">{CLAN_ROLES[m.role]}{m.joined ? " \u2022 Joined on " + day(m.joined) : ""}</p></div>
              <RowButton tip="Edit member" icon={Pencil} onClick={() => setMember(m)} />
            </div>
          ))}
          {!c.members.length && <p className="text-secondary-light">This clan doesn&apos;t have any members.</p>}
        </div>
      </div>
      {asking && <Confirm title="Delete clan" text={'Are you sure you want to delete the clan "' + c.name + '"? This action cannot be undone.'} onClose={() => setAsking(false)} onConfirm={() => del.mutate({ id: c.id })} />}
      <AddMember open={adding} onOpenChange={setAdding} clan={c} />
      <EditMember key={member?.name} open={!!member} onOpenChange={(v) => { if (!v) setMember(null); }} clan={c} member={member} />
    </FieldsDisabledProvider>
  );
}
function AddMember({ open, onOpenChange, clan }: SheetState & { clan: Clan }) {
  const add = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Adding member...", success: "Member added successfully!", error: "Failed to add member: " }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({ formId: "add-clan-member-staff", defaultValues: { member: null as StaffUser | null }, validators: { onChange: z.object({ member: z.custom((u) => !!u, "No member selected.") }) as never }, onSubmit: ({ value }) => add.mutateAsync({ id: clan.id, op: "add", name: value.member!.name }).catch(() => {}) });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add Clan Member" sub="Add a new member to this clan." className="overflow-y-scroll">
      <FieldsDisabledProvider value={add.isPending}>
        <form id="add-clan-member-staff" onSubmit={submits(form)}>
          <SheetFields><form.AppField name="member">{(x) => <x.UserField label="Member" required placeholder="Select a user to add" tagOptions={{ showFullName: true }} />}</form.AppField></SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Add member" classname="w-2/3" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
function EditMember({ open, onOpenChange, clan, member: m }: SheetState & { clan: Clan; member: Member | null }) {
  const done = () => onOpenChange(false), save = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Updating member...", success: "Member updated successfully!", error: "Failed to update member: " }, done), kick = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Kicking member...", success: "Member kicked successfully!", error: "Failed to kick member: " }, done), busy = save.isPending || kick.isPending, [asking, setAsking] = useState(false);
  const form = useStaffForm({ formId: "edit-clan-member-staff", defaultValues: { role: String(m?.role ?? 0) as string | null }, onSubmit: ({ value }) => save.mutateAsync({ id: clan.id, op: "role", name: m!.name, role: Number(value.role) }).catch(() => {}) });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Edit Clan Member" sub="Update member role or remove them from the clan." className="overflow-y-scroll">
      {m && (
        <FieldsDisabledProvider value={busy}>
          <form id="edit-clan-member-staff" onSubmit={submits(form)}>
            <SheetFields>
              <h2 className="flex items-center"><Avatar name={m.name} className="size-15 mr-2" smallBadge />{m.name}</h2>
              <form.AppField name="role">{(x) => <x.DropdownField label="Role" options={["0", "1", "2"]} optionsDisplay={CLAN_ROLES} required placeholder="Select a role" />}</form.AppField>
            </SheetFields>
            <SheetFooter>
              <div className="flex w-full gap-2">
                <form.AppForm><form.SubscribeButton label="Edit member" classname="w-2/3" /></form.AppForm>
                <Button disabled={busy} type="button" variant="destructive" className="w-1/3" onClick={() => setAsking(true)}><LogOut /> Kick Member</Button>
              </div>
            </SheetFooter>
          </form>
          {asking && <Confirm title="Confirm kick" button="Kick" destructive text={"Are you sure you want to kick " + m.name + " from the clan?"} onClose={() => setAsking(false)} onConfirm={() => kick.mutate({ id: clan.id, op: "kick", name: m.name })} />}
        </FieldsDisabledProvider>
      )}
    </Sheet>
  );
}
