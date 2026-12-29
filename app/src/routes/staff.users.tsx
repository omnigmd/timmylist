import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Copy, Gavel, ImageUp, Info, Pencil, Plus, Trash, Undo2 } from "lucide-react";
import { z } from "zod";
import { useUrl, text } from "../lib/url";
import { day, dayTime, useScope, useStaff, useStaffSave, useUsers, type Role, type UserRow } from "../lib/staff";
import { useAuth } from "../lib/auth";
import { Avatar } from "../components/Avatar";
import { Flag } from "../components/aredl";
import { Load } from "../components/Load";
import { Pager } from "../components/Picker";
import { Confirm, Dialog } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { act, toast } from "../components/Toaster";
import { useStaffForm } from "../components/staff/form";
import { AccountTag } from "../components/staff/chips";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";
import { DiscordLink } from "./staff.submissions.$id";

// AREDL's Users page. Its staff windows of the profile page (user information, "Edit User", "Ban history") open from here.
export const Route = createFileRoute("/staff/users")({ component: UsersPage });
type Filters = { name_filter: string | null; placeholder_filter: boolean | null; account_status_filter: number | null };
const DEF: Filters = { name_filter: null, placeholder_filter: null, account_status_filter: null };
type Ban = { t: number; why: string; until: number; by: string; end: number; notes: string };
type Full = { user: UserRow; description: string; roles: Role[]; own_picture: boolean; bans: Ban[] };

function UsersPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]"><h1 className="text-secondary-foreground">Users</h1><Users /></ScrollArea>
      </div>
    </main>
  );
}

function Users() {
  const q = useUsers(), f = useFilters("users-filters", DEF), F = f.filters, { hasScope } = useScope(), [creating, setCreating] = useState(false);
  const [edit, setEdit] = useUrl<string | null>("edit", null, text(40)), [ban, setBan] = useUrl<string | null>("bans", null, text(40)), [info, setInfo] = useState<string | null>(null);
  const found = useMemo(() => (q.data?.users || []).filter((u) => (!F.name_filter || (u.name + " " + (u.username || "")).toLowerCase().includes(String(F.name_filter).toLowerCase())) && (F.placeholder_filter == null || u.placeholder === F.placeholder_filter) && (F.account_status_filter == null || u.status === Number(F.account_status_filter))), [q.data, JSON.stringify(F)]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />, open = (u: UserRow) => (hasScope("user_modify") ? setEdit(u.name) : setBan(u.name));
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } });
  return (
    <>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}>
        <form.AppField name="name_filter">{(x) => <x.TextField label="Name" placeholder="Filter by name" />}</form.AppField>
        <form.AppField name="placeholder_filter">{(x) => <x.DropdownBooleanField label="User type" optionEnabled="Only placeholders" optionDisabled="Only non-placeholders" placeholder="All" allowNull />}</form.AppField>
        <form.AppField name="account_status_filter">{(x) => <x.AccountStatusField label="Account status" placeholder="All" allowNull showDataWrapperStyling />}</form.AppField>
      </FilterBar>
      <div className="flex justify-between py-2">
        {(hasScope("user_modify") || hasScope("placeholder_create")) && <Button onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create user</Button>}
        {pager}
      </div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(u) => u.name} onRow={open} noHeadOnMobile
        columns={[
          { head: "User", cell: (u) => (
            <div className="flex gap-2">
              <Avatar name={u.name} className="size-9 mr-1" />
              <div className="flex flex-col gap-1"><p className="text-base/1">{u.name}</p><p className="text-xs/1 text-muted-foreground">{u.username || u.name}<span>{u.placeholder ? " (Placeholder)" : ""}</span></p></div>
            </div>
          ) },
          { head: "Country", cell: (u) => <Flag cc={u.country} /> },
          { head: "Created on", cell: (u) => day(u.created_at) },
          { head: "Account Status", cell: (u) => <AccountTag item={u.status} /> },
          { head: "", cell: (u) => (
            <div className="flex items-center gap-1">
              <RowButton tip="User information" icon={Info} onClick={() => setInfo(u.name)} />
              {hasScope("user_modify") && <RowButton tip="Edit user" icon={Pencil} onClick={() => setEdit(u.name)} />}
              {hasScope("user_ban") && <RowButton tip="Ban history" icon={Gavel} onClick={() => setBan(u.name)} />}
              <NewTabButton to={{ to: "/profile/user/$name", params: { name: u.name } }} />
            </div>
          ) },
        ]}
        mobileRow={(u) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between">
              <div className="flex gap-2">
                <Avatar name={u.name} className="size-9 mr-1" />
                <div className="flex flex-col gap-1"><p className="text-base/1">{u.name}</p><p className="text-xs/1 text-muted-foreground">{u.username || u.name}</p></div>
              </div>
              <div className="flex flex-col gap-1"><p className="text-xs text-primary">{u.placeholder ? " PLACEHOLDER" : ""}</p>{u.status > 0 && <AccountTag item={u.status} />}</div>
            </div>
            <div className="flex justify-between items-end">
              <div className="flex">{hasScope("user_modify") && <RowButton tip="Edit user" icon={Pencil} onClick={() => setEdit(u.name)} />}{hasScope("user_ban") && <RowButton tip="Ban history" icon={Gavel} onClick={() => setBan(u.name)} />}</div>
              <p className="text-right text-secondary-light text-xs">Joined on {day(u.created_at)}</p>
            </div>
          </div>
        )} />
      <div className="py-2">{pager}</div>
      <NewUser open={creating} onOpenChange={setCreating} />
      <EditUser name={edit} onClose={() => setEdit(null)} />
      {ban && <Bans name={ban} onClose={() => setBan(null)} />}
      {info && <Information name={info} onClose={() => setInfo(null)} />}
    </>
  );
}

function NewUser({ open, onOpenChange }: SheetState) {
  const add = useStaffSave<{ name: string }>("adUserAdd", { loading: "Creating placeholder user...", success: "Placeholder user created!", error: "Failed to create placeholder user: " }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({ formId: "new-user-staff", defaultValues: { global_name: null as string | null }, validators: { onChange: z.object({ global_name: z.string({ error: "No username provided." }).max(30, "Names are at most 30 characters.") }) as never }, onSubmit: ({ value }) => add.mutateAsync({ name: value.global_name! }).catch(() => {}) });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New user" sub="This will create a new empty placeholder user account.">
      <FieldsDisabledProvider value={add.isPending}>
        <form id="new-user-staff" onSubmit={submits(form)}>
          <SheetFields><form.AppField name="global_name">{(x) => <x.TextField label="Username" required placeholder="Username for the placeholder user" />}</form.AppField></SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label="Create user" classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}

/** cuts a picture to a small square, as a profile picture */
const square = (file: File) => new Promise<string>((ok, no) => {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const s = Math.min(im.width, im.height), c = document.createElement("canvas"); c.width = c.height = 192; c.getContext("2d")!.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 192, 192); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.85)); };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error("Couldn't read that image")); };
  im.src = url;
});

function EditUser({ name, onClose }: { name: string | null; onClose: () => void }) {
  const last = useRef(name || ""); if (name) last.current = name;
  const q = useStaff<Full>("adGetUser", { name: last.current }, !!name), d = q.data;
  return (
    <Sheet open={!!name} onOpenChange={(v) => { if (!v) onClose(); }} title="Edit User" sub="Change profile details and permissions." className="overflow-y-scroll">
      {d && d.user.name.toLowerCase() === last.current.toLowerCase() ? <EditForm key={d.user.name} data={d} onClose={onClose} /> : q.isError ? <p className="p-6">{(q.error as Error).message}</p> : <div className="p-12"><Load /></div>}
    </Sheet>
  );
}
function EditForm({ data: d, onClose }: { data: Full; onClose: () => void }) {
  const A = useAuth(), { hasScope } = useScope(), u = d.user, nav = useNavigate(), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null);
  const values = { global_name: u.name as string | null, description: (d.description || null) as string | null, country: u.country as string | null, roles: d.roles as Role[] | null, picture: null as string | null };
  const save = useStaffSave<Record<string, unknown>>("adUserSave", { loading: "Updating user...", success: "User updated successfully!", error: "Failed to update user: " }, () => onClose());
  const del = useStaffSave<{ name: string }, { kept: number }>("adUserDel", { loading: "Deleting user...", success: (r) => (r.kept ? "User deleted, their verifications were kept" : "User deleted successfully!"), error: "Failed to delete user: " }, () => onClose());
  const form = useStaffForm({
    formId: "edit-user-staff", defaultValues: values,
    validators: { onChange: z.object({ global_name: z.string({ error: "No name provided." }), description: z.string().max(300, "The description is at most 300 characters.").nullable(), country: z.string().nullable(), roles: z.any(), picture: z.any() }) as never },
    onSubmit: async ({ value: v }) => {
      setBusy(true);
      try {
        let now = u.name; const next = (v.global_name || "").trim(), rest = (v.description || "") !== d.description || v.country !== u.country || v.picture !== null || JSON.stringify(v.roles?.map((r) => r.id).sort()) !== JSON.stringify(d.roles.map((r) => r.id).sort());
        if (next !== u.name) {
          // everything saved under the old name moves along (records, levels, clan ...)
          const r = await act<{ ok?: boolean; message?: string; to?: string; me?: boolean }>({ loading: "Changing name...", success: "Changed " + u.name + " to " + next, error: "Failed to change name: " }, () => A.call("nameSet", { from: u.username || u.name, to: next }) as Promise<{ ok?: boolean; message?: string; to?: string; me?: boolean }>);
          if (r.ok === false) return; now = r.to || next; if (r.me && !rest) { location.reload(); return; }
        }
        if (rest) await save.mutateAsync({ name: now, description: v.description || "", country: v.country || "", ...(hasScope("role_assign") ? { roles: v.roles?.map((r) => r.id) } : {}), ...(v.picture !== null ? { picture: v.picture } : {}) }).catch(() => {});
        else { nav({ to: "/staff/users", search: true }); onClose(); }
      } finally { setBusy(false); }
    },
  });
  useEffect(() => { form.reset(values); }, [JSON.stringify([d.description, u.country, d.roles.map((r) => r.id)])]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FieldsDisabledProvider value={busy || save.isPending || del.isPending}>
      <form id="edit-user-staff" onSubmit={submits(form)}>
        <SheetFields>
          <form.AppField name="global_name">{(x) => <x.TextField label="Name" required placeholder="User name" />}</form.AppField>
          <form.AppField name="description">{(x) => <x.TextAreaField classname="w-lg max-w-full" label="Description" placeholder="User description" />}</form.AppField>
          <form.AppField name="country">{(x) => <x.CountryField label="Country" required placeholder="Select Country" />}</form.AppField>
          {hasScope("role_assign") && <form.AppField name="roles">{(x) => <x.RolesField label="Roles" />}</form.AppField>}
          <form.AppField name="picture">
            {(x) => (
              <div className="flex flex-col">
                <label>Profile picture</label>
                {d.own_picture && <p className="text-secondary-light leading-snug">This user picked their own picture, which is shown instead of this one.</p>}
                <div className="flex items-center gap-3 py-2">
                  <Avatar name={u.name} src={x.state.value ?? undefined} className="size-12" />
                  <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) square(f).then((s) => x.handleChange(s), (err: Error) => toast(err.message, true)); }} />
                  <Button type="button" variant="outline" onClick={() => file.current?.click()}><ImageUp className="w-4 h-4 mr-2" /> Upload</Button>
                  {(u.picture || x.state.value) && <Button type="button" variant="ghost" onClick={() => x.handleChange(x.state.value === "" ? null : "")}>{x.state.value === "" ? "Keep picture" : "Remove"}</Button>}
                </div>
              </div>
            )}
          </form.AppField>
        </SheetFields>
        <SheetFooter className="gap-2">
          <form.AppForm><form.SubscribeButton label="Edit user" classname="sm:w-2/3" /></form.AppForm>
          {u.placeholder && <Button disabled={busy || del.isPending} variant="destructive" type="button" className="sm:w-1/3" onClick={() => setAsking(true)}><Trash className="mr-2" />Delete user</Button>}
        </SheetFooter>
        {asking && <Confirm title="Confirm Delete" text="Are you sure you want to delete this user? This action cannot be undone. It will delete their records. If they have verifications, those will be kept and they will stay as a placeholder user." destructive onClose={() => setAsking(false)} onConfirm={() => del.mutate({ name: u.name })} />}
      </form>
    </FieldsDisabledProvider>
  );
}

function Information({ name, onClose }: { name: string; onClose: () => void }) {
  const q = useStaff<Full>("adGetUser", { name }), u = q.data?.user;
  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="flex flex-col gap-0">
      <label htmlFor={label}>{label}:</label>
      <div className="flex gap-2 items-center"><p id={label} className="font-normal text-xl bg-background-dark rounded-md px-2 py-0.5 break-all">{value}</p><Copy role="button" aria-label={"Copy " + label} onClick={() => navigator.clipboard?.writeText(value).then(() => toast("Value copied to clipboard", "info"))} className="h-4 w-4 shrink-0 cursor-pointer text-secondary-foreground hover:text-secondary-light transition-colors" /></div>
    </div>
  );
  return (
    <Dialog title="User information" className="w-2xl" onClose={onClose}>
      {!u ? <div className="p-8"><Load /></div> : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-8"><Row label="Global Name" value={u.name} /><Row label="Username" value={u.username || u.name} /></div>
          {u.uid && <Row label="Account ID" value={u.uid} />}
          {!!u.created_at && <Row label="Account creation date" value={dayTime(u.created_at)} />}
          {u.placeholder ? (
            <p className=" text-secondary-foreground bg-pending-transparent border-pending border rounded-md p-2"><Info className="inline h-4 w-4" /> This user is a placeholder account and is not associated with a real discord user.</p>
          ) : u.discord ? <div className="flex justify-between items-center"><div className="flex gap-4 items-center"><DiscordLink id={u.discord} /><Row label="Discord ID" value={u.discord} /></div></div> : null}
        </div>
      )}
    </Dialog>
  );
}

const LONG = "min-w-32 max-w-60 whitespace-pre-wrap wrap-break-word";
function Bans({ name, onClose }: { name: string; onClose: () => void }) {
  const q = useStaff<Full>("adGetUser", { name }), { hasScope } = useScope(), may = hasScope("user_ban"), [adding, setAdding] = useState(false), [edit, setEdit] = useState<Ban | null>(null), [end, setEnd] = useState(false), shown = q.data?.user.name || name;
  const revoke = useStaffSave<{ name: string }>("adBanRevoke", { loading: "Revoking ban...", success: "Ban revoked successfully!", error: "Failed to revoke ban: " });
  return (
    <Dialog title="Ban history" sub={"Ban " + shown + ", or revoke/edit their existing bans."} className="w-6xl" headClass="pr-8" noScroll onClose={onClose}>
      <ScrollArea className="min-h-0 flex-1 pr-3">
        <div className="space-y-4">
          <div className="flex justify-end"><Button type="button" disabled={!may || revoke.isPending} onClick={() => setAdding(true)}><Gavel className="size-7 mr-2" /> Ban user</Button></div>
          <div className="overflow-x-auto">
            <DataTable isLoading={q.isPending} rows={q.data?.bans || []} id={(b) => b.t} columns={[
              { head: "Type", cell: () => <AccountTag item={3} /> },
              { head: "Reason", cell: (b) => <p className={LONG}>{b.why || "None"}</p> },
              { head: "Staff notes", cell: (b) => <p className={LONG}>{b.notes || "None"}</p> },
              { head: "Added by", cell: (b) => b.by || "Unknown" },
              { head: "Created", cell: (b) => dayTime(b.t) },
              { head: "Expires", cell: (b) => (b.until ? dayTime(b.until) : "Permanent") },
              { head: "Ended", cell: (b) => (b.end ? dayTime(b.end) : "Active") },
              { head: "", cell: (b) => (
                <div className="flex items-center gap-1">
                  <RowButton tip="Edit ban" icon={Pencil} disabled={!may || revoke.isPending} onClick={() => setEdit(b)} />
                  {!b.end && <RowButton tip="Revoke ban" icon={Undo2} variant="destructive" disabled={!may || revoke.isPending} onClick={() => setEnd(true)} />}
                </div>
              ) },
            ]} />
          </div>
        </div>
      </ScrollArea>
      <BanSheet open={adding} onOpenChange={setAdding} name={shown} />
      <BanSheet key={edit?.t} open={!!edit} onOpenChange={(v) => { if (!v) setEdit(null); }} name={shown} ban={edit || undefined} />
      {end && <Confirm title="Revoke ban" text="Are you sure you want to manually revoke this ban? This will restore the user's account status from before the ban." button="Revoke ban" destructive onClose={() => setEnd(false)} onConfirm={() => revoke.mutate({ name: shown })} />}
    </Dialog>
  );
}
/** "Ban user", or "Edit ban" when there is one */
function BanSheet({ open, onOpenChange, name, ban }: SheetState & { name: string; ban?: Ban }) {
  const done = () => { onOpenChange(false); form.reset(); };
  const add = useStaffSave<Record<string, unknown>>("adBanAdd", { loading: "Banning user...", success: "User banned successfully!", error: "Failed to ban user: " }, done), save = useStaffSave<Record<string, unknown>>("adBanEdit", { loading: "Updating ban...", success: "Ban updated successfully!", error: "Failed to update ban: " }, done);
  const form = useStaffForm({
    formId: "user-ban-staff", defaultValues: { account_status: "List banned", reason: (ban?.why || null) as string | null, staff_notes: (ban?.notes || null) as string | null, expires_at: null as number | null },
    validators: { onChange: z.object({ account_status: z.any(), reason: z.string({ error: "Enter a ban reason." }).max(300), staff_notes: z.string().max(500).nullable(), expires_at: z.number().nullable().refine((t) => t == null || t > Date.now(), "The expiration date must be in the future.") }) as never },
    onSubmit: ({ value: v }) => (ban ? save.mutateAsync({ name, t: ban.t, reason: v.reason, notes: v.staff_notes || "" }) : add.mutateAsync({ name, reason: v.reason, notes: v.staff_notes || "", until: v.expires_at || 0 })).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={ban ? "Edit ban" : "Ban user"} sub={ban ? "Update this ban's details." : "Bans this user. If they are already banned, their existing ban will be revoked and the new one will take effect."}>
      <FieldsDisabledProvider value={add.isPending || save.isPending}>
        <form id="user-ban-staff" onSubmit={submits(form)}>
          <div className="flex flex-col gap-4 p-6">
            {!ban && <form.AppField name="account_status">{(x) => <x.DropdownField label="Type" placeholder="Select ban type" options={["List banned"]} required classname="w-fit" />}</form.AppField>}
            <form.AppField name="reason">{(x) => <x.TextAreaField label="Reason" placeholder="Enter a ban reason" classname="w-full" labelNotes="Public reason for the ban, that will be publicly shown to the user." required />}</form.AppField>
            <form.AppField name="staff_notes">{(x) => <x.TextAreaField label="Staff notes" labelNotes="Private additional staff notes, that will not be shown to the user." placeholder="Enter staff notes" classname="w-full" />}</form.AppField>
            {!ban && <form.AppField name="expires_at">{(x) => <x.DateTimeField label="Expires at" labelNotes="Leave empty for permanent." />}</form.AppField>}
          </div>
          <SheetFooter><form.AppForm><form.SubscribeButton label={ban ? "Save ban" : "Ban User"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
