import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus } from "lucide-react";
import { useUrl, text } from "../lib/url";
import { day, useStaff } from "../lib/staff";
import { Pager } from "../components/Picker";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { EditClan, clanSchema, useSaveClan, type Clan } from "../components/staff/Clans";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// AREDL's Clans page. Its staff windows of a clan's page ("Edit Clan", "Add Clan Member", "Edit Clan Member") open from here.
export const Route = createFileRoute("/staff/clans")({ component: ClansPage });
const DEF: { name_filter: string | null } = { name_filter: null };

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
      <DataTable isLoading={q.isPending} rows={p.rows} id={(c) => c.id} link={(c) => ({ to: "/profile/clan/$tag", params: { tag: c.tag } })} noHeadOnMobile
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

function NewClan({ open, onOpenChange }: SheetState) {
  const save = useSaveClan("create", () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({ formId: "new-clan-staff", defaultValues: { name: null as string | null, tag: null as string | null, description: null as string | null }, validators: { onChangeAsyncDebounceMs: 500, onChange: clanSchema as never }, onSubmit: ({ value }) => save.mutateAsync({ ...value, description: value.description || "" }).catch(() => {}) });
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
