// AREDL's staff windows of a clan's page: "Edit Clan", "Add Clan Member" and "Edit Clan Member". They open from there and from the Clans page.
import { useEffect, useState } from "react";
import { LogOut, Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { day, useStaffSave, type StaffUser } from "../../lib/staff";
import { PickedAvatar } from "../Avatar";
import { Confirm } from "../SettingsDialog";
import { FieldsDisabledProvider, submits } from "../useAppForm";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { useStaffForm } from "./form";
import { RowButton } from "./parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "./Sheet";

export type Member = { name: string; role: number; joined: number };
export type Clan = { id: string; tag: string; name: string; description: string; created_at: number; members: Member[] };
export const CLAN_ROLES = ["Member", "Vice-Leader", "Leader"];

export const clanSchema = z.object({ name: z.string({ error: "No clan name provided." }).max(100, "The clan name must be at most 100 characters."), tag: z.string({ error: "No clan tag provided." }).max(5, "The clan tag must be at most 5 characters."), description: z.string().max(300, "The clan description must be at most 300 characters.").nullable() });
export const useSaveClan = (word: "create" | "update", done: () => void) => useStaffSave<Record<string, unknown>>("adClanSave", { loading: (word === "create" ? "Creating" : "Updating") + " clan...", success: "Clan " + word + "d successfully!", error: "Failed to " + word + " clan: " }, done);
/** `onPage`: opened from the clan's own page, which has its members (and their pencils) itself. There the windows stay open after saving, as on AREDL */
type OnPage = { onPage?: boolean; /** the tag it has now */ onSaved?: (tag: string) => void; onDeleted?: () => void };
export function EditClan({ clan, open, onOpenChange, ...more }: SheetState & OnPage & { clan?: Clan }) {
  const [last, setLast] = useState(clan), c = clan || last; useEffect(() => { if (clan) setLast(clan); }, [clan]);
  return <Sheet open={open} onOpenChange={onOpenChange} title="Edit Clan" sub="Update clan details or remove the clan." className="overflow-y-scroll">{c && <ClanForm key={c.id} clan={c} close={() => onOpenChange(false)} {...more} />}</Sheet>;
}
function ClanForm({ clan: c, close, onPage, onSaved, onDeleted }: OnPage & { clan: Clan; close: () => void }) {
  const save = useSaveClan("update", () => onSaved?.(String(form.state.values.tag || c.tag).trim())), del = useStaffSave<{ id: string }>("adClanDel", { loading: "Deleting clan...", success: "Clan deleted successfully!", error: "Failed to delete clan: " }, () => { close(); onDeleted?.(); }), busy = save.isPending || del.isPending;
  const [asking, setAsking] = useState(false), [adding, setAdding] = useState(false), [member, setMember] = useState<Member | null>(null), values = { name: c.name as string | null, tag: c.tag as string | null, description: (c.description || null) as string | null };
  const form = useStaffForm({ formId: "edit-clan-staff", defaultValues: values, validators: { onChangeAsyncDebounceMs: 500, onChange: clanSchema as never }, onSubmit: ({ value }) => save.mutateAsync({ id: c.id, ...value, description: value.description || "" }).catch(() => {}) });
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
            <Button disabled={busy} variant="destructive" type="button" onClick={() => setAsking(true)}><Trash /> Delete clan</Button>
          </div>
        </SheetFooter>
      </form>
      {!onPage && <div className="px-6 pb-6">
        <Separator className="my-4" />
        <div className="flex items-center justify-between mb-2"><h2>Members ({c.members.length})</h2><Button type="button" onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-2" /> Add member</Button></div>
        <div className="flex flex-col gap-1">
          {c.members.map((m) => (
            <div key={m.name} className="flex items-center gap-2 rounded-xl bg-background-dark px-3 py-2">
              <PickedAvatar name={m.name} className="size-9 mr-1" />
              <div className="min-w-0 flex-1"><p className="truncate">{m.name}</p><p className="text-xs text-secondary-light">{CLAN_ROLES[m.role]}{m.joined ? " \u2022 Joined on " + day(m.joined) : ""}</p></div>
              <RowButton tip="Edit member" icon={Pencil} onClick={() => setMember(m)} />
            </div>
          ))}
          {!c.members.length && <p className="text-secondary-light">This clan doesn&apos;t have any members.</p>}
        </div>
      </div>}
      {asking && <Confirm title="Delete clan" text={'Are you sure you want to delete the clan "' + c.name + '"? This action cannot be undone.'} onClose={() => setAsking(false)} onConfirm={() => del.mutate({ id: c.id })} />}
      <AddMember open={adding} onOpenChange={setAdding} clan={c} />
      <EditMember key={member?.name} open={!!member} onOpenChange={(v) => { if (!v) setMember(null); }} clan={c} member={member} />
    </FieldsDisabledProvider>
  );
}
export function AddMember({ open, onOpenChange, clan, onPage }: SheetState & { clan: Clan; onPage?: boolean }) {
  const add = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Adding member...", success: "Member added successfully!", error: "Failed to add member: " }, () => { if (!onPage) { onOpenChange(false); form.reset(); } });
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
export function EditMember({ open, onOpenChange, clan, member: m, onPage }: SheetState & { clan: Clan; member: Member | null; onPage?: boolean }) {
  const done = () => onOpenChange(false), save = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Updating member...", success: "Member updated successfully!", error: "Failed to update member: " }, () => { if (!onPage) done(); }), kick = useStaffSave<Record<string, unknown>>("adClanMember", { loading: "Kicking member...", success: "Member kicked successfully!", error: "Failed to kick member: " }, done), busy = save.isPending || kick.isPending, [asking, setAsking] = useState(false);
  const role = String(m?.role ?? 0) as string | null, form = useStaffForm({ formId: "edit-clan-member-staff", defaultValues: { role }, onSubmit: ({ value }) => save.mutateAsync({ id: clan.id, op: "role", name: m!.name, role: Number(value.role) }).catch(() => {}) });
  useEffect(() => { form.reset({ role }); }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Edit Clan Member" sub="Update member role or remove them from the clan." className="overflow-y-scroll">
      {m && (
        <FieldsDisabledProvider value={busy}>
          <form id="edit-clan-member-staff" onSubmit={submits(form)}>
            <SheetFields>
              <h2 className="flex items-center"><PickedAvatar name={m.name} className="size-15 mr-2" smallBadge />{m.name}</h2>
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
