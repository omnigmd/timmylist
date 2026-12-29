import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { cn } from "../lib/cn";
import { useAuth } from "../lib/auth";
import { useScope, useStaff, useStaffSave, type Role, type StaffUser } from "../lib/staff";
import { Box, Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { PermissionTags, UserTags } from "../components/staff/chips";
import { RowButton } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { Separator } from "../components/ui/separator";
import { DataTable } from "../components/ui/table";

// AREDL's Roles page. A role gives permissions, and (unless it is hidden) is shown on the home page and on profiles
export const Route = createFileRoute("/staff/roles")({ component: RolesPage });
type RoleX = Role & { inherits: string | null };
type Answer = { roles: RoleX[]; rank: number; owner: boolean };

function RolesPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]"><h1 className="text-secondary-foreground">Roles</h1><Roles /></ScrollArea>
      </div>
    </main>
  );
}
function Roles() {
  const q = useStaff<Answer>("adGetRoles"), { hasScope } = useScope(), all = q.data?.roles || [], may = hasScope("role_modify"), [creating, setCreating] = useState(false), [edit, setEdit] = useState<RoleX | null>(null), [open, setOpen] = useState(false), [gone, setGone] = useState<RoleX | null>(null);
  const del = useStaffSave<{ id: string }>("adRoleDel", { loading: "Deleting role...", error: "Failed to delete role: ", success: "Role deleted successfully" });
  const buttons = (r: RoleX) => (r.fixed ? !q.data?.owner : r.level >= (q.data?.rank || 0)) ? null : (
    <div className="flex items-center gap-1">
      <RowButton tip="Edit role" icon={Pencil} disabled={del.isPending} onClick={() => { setEdit(r); setOpen(true); }} />
      {may && !r.fixed && <RowButton tip={r.users.length === 0 ? "Delete role" : "To delete a role, remove all users first"} icon={Trash} variant="destructive" disabled={del.isPending} className={cn(r.users.length > 0 && "opacity-50 cursor-not-allowed")} onClick={() => { if (!r.users.length) setGone(r); }} />}
    </div>
  );
  const sorted = (l: StaffUser[]) => [...l].sort((a, b) => a.name.localeCompare(b.name)), hidden = (r: RoleX) => <Box disabled={del.isPending} on={r.hidden} label="Hidden" className="hover:cursor-default" />;
  return (
    <>
      {may && <div className="flex justify-between py-2"><Button disabled={del.isPending} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create role</Button></div>}
      <DataTable isLoading={q.isPending} rows={all} id={(r) => r.id} noHeadOnMobile
        columns={[
          { head: "Role Name", cell: (r) => r.name },
          { head: "Privilege Level", cell: (r) => r.level },
          { head: "Hidden", cell: hidden },
          { head: "Users", cell: (r) => <UserTags items={sorted(r.users)} highContrast /> },
          { head: "", cell: buttons },
        ]}
        mobileRow={(r) => (
          <div className="bg-background-darker p-2 space-y-1">
            <div className="flex justify-between"><h3>{r.name}</h3>{buttons(r)}</div>
            <p className="text-xs">Privilege Level: {r.level}</p>
            <div className="text-xs items-center flex gap-2">Hidden: {hidden(r)}</div>
            <div className="flex flex-col"><p className="text-xs">Users:</p><UserTags highContrast showFullName items={r.users} /></div>
            <div className="flex flex-col"><p className="text-xs">Permissions:</p><PermissionTags highContrast items={r.perms} /></div>
          </div>
        )} />
      <RoleSheet open={creating} onOpenChange={setCreating} all={all} />
      <RoleSheet key={edit?.id} open={open} onOpenChange={setOpen} role={edit || undefined} all={all} />
      {gone && <Confirm title="Delete role" text="Are you sure you want to delete this role? This action cannot be undone." onClose={() => setGone(null)} onConfirm={() => del.mutate({ id: gone.id })} />}
    </>
  );
}

function RoleSheet({ open, onOpenChange, role: r, all }: SheetState & { role?: RoleX; all: RoleX[] }) {
  const { hasScope } = useScope(), A = useAuth(), full = hasScope("role_modify") && !r?.fixed, assign = hasScope("role_assign"), word = r ? "Updating" : "Creating";
  const save = useStaffSave<Record<string, unknown>>("adRoleSave", { loading: word + " role...", error: "Failed to " + (r ? "update" : "create") + " role: ", success: "Role " + (r ? "updated" : "created") + " successfully" }, () => { onOpenChange(false); if (!r) form.reset(); });
  const values = { name: (r?.name || null) as string | null, level: (r ? r.level : 0) as number | null, hidden: r?.hidden || false, users: (r?.users || []) as StaffUser[] | null, perms: (r?.perms || []) as string[] | null, inherits: (all.find((x) => x.id === r?.inherits) || null) as Role | null };
  const form = useStaffForm({
    formId: "role-staff" + (r?.id || ""), defaultValues: values,
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ name: z.string({ error: "No role description provided." }), level: z.number({ error: "No privilege level provided." }).min(0).max(100), hidden: z.boolean(), users: z.any(), perms: z.any(), inherits: z.any() }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(r ? { id: r.id } : {}), name: v.name, level: v.level, hidden: v.hidden, ...(assign ? { users: (v.users || []).map((u) => u.name) } : {}), perms: v.perms || [], inherits: v.inherits?.id || null }).catch(() => {}),
  });
  useEffect(() => { form.reset(values); }, [JSON.stringify(values)]); // eslint-disable-line react-hooks/exhaustive-deps
  const from = (id?: string | null, n = 0): string[] => { const x = all.find((y) => y.id === id) as RoleX | undefined; return !x || n > 8 ? [] : [...x.perms, ...from(x.inherits, n + 1)]; };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={r ? "Edit role" : "New role"} sub={r ? "Update role settings and assigned users." : "Register a new role"}>
      <FieldsDisabledProvider value={save.isPending}>
        <form id={"role-staff" + (r?.id || "")} onSubmit={submits(form)}>
          <SheetFields>
            {full && (
              <>
                <form.AppField name="name">{(x) => <x.TextField label="Role Name" required placeholder="Role name" />}</form.AppField>
                <form.AppField name="level">{(x) => <x.NumberField label="Privilege Level" labelNotes="This is used to order roles and determine which roles can edit other roles." required placeholder="Privilege level" />}</form.AppField>
                <form.AppField name="hidden">{(x) => <x.CheckboxField label="Hidden" labelNotes="Whether or not this role should be hidden on the homepage and on the profile pages." />}</form.AppField>
                {r && <Separator />}
              </>
            )}
            {assign && <form.AppField name="users">{(x) => <x.UsersField tagOptions={{ highContrast: true, showFullName: true }} onlyVerified={!!r?.fixed} label="Users" labelNotes={r?.fixed ? "Admins can do everything in this panel. Only the owner can change who they are." : "Users to assign this role to."} />}</form.AppField>}
            {full && (
              <>
                <Separator />
                <div className="flex flex-col gap-2">
                  <div><h3 className="font-semibold">Permissions</h3><p className="text-secondary-light">You can edit below the permissions granted by this role.</p></div>
                  <form.AppField name="perms">{(x) => <x.PermissionsField tagOptions={{ highContrast: true }} allowed={(p) => A.isAdmin || hasScope(p)} label="Direct Permissions" labelNotes="Permissions this role directly grants" />}</form.AppField>
                  <form.AppField name="inherits">{(x) => <x.RoleField classname="w-fit" except={r?.id || true} label="Inherits From Role" labelNotes="The role this role inherits permissions from." />}</form.AppField>
                </div>
                <Separator />
                <div><h3 className="font-semibold">Resulting Permissions</h3><p className="text-secondary-light">These are all the permissions that this role will grant, including inherited ones.</p></div>
                <form.Subscribe selector={(s) => s.values}>{(v) => <PermissionTags items={[...new Set([...(v.perms || []), ...from(v.inherits?.id)])]} highContrast />}</form.Subscribe>
              </>
            )}
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label={r ? "Edit role" : "Create role"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
