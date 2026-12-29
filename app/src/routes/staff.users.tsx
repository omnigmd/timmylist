import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Gavel, Info, Pencil, Plus } from "lucide-react";
import { z } from "zod";
import { useUrl, text } from "../lib/url";
import { day, useScope, useStaffSave, useUsers, type UserRow } from "../lib/staff";
import { PickedAvatar } from "../components/Avatar";
import { Flag } from "../components/aredl";
import { Pager } from "../components/Picker";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { AccountTag } from "../components/staff/chips";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Bans, EditUser, Information } from "../components/staff/Users";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// AREDL's Users page. Its staff windows of the profile page (user information, "Edit User", "Ban history") open from here.
export const Route = createFileRoute("/staff/users")({ component: UsersPage });
type Filters = { name_filter: string | null; placeholder_filter: boolean | null; account_status_filter: number | null };
const DEF: Filters = { name_filter: null, placeholder_filter: null, account_status_filter: null };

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
              <PickedAvatar name={u.name} className="size-9 mr-1" />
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
                <PickedAvatar name={u.name} className="size-9 mr-1" />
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
