import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { useList, type Mode } from "../lib/url";
import { useStaff, useStaffSave, type LevelTag } from "../lib/staff";
import { ListTabs } from "../components/aredl";
import { Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { LevelTagTags } from "../components/staff/chips";
import { RowButton } from "../components/staff/parts";
import { Sheet, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// AREDL's Tags page: the tags levels can have, for each list
export const Route = createFileRoute("/staff/tags")({ component: TagsPage });
type Tag = LevelTag & { levels: number };

function TagsPage() {
  const [list, setList] = useList();
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center"><h1 className="text-secondary-foreground">Tags</h1><ListTabs plain value={list} onChange={setList} /></div>
          <Tags key={list} list={list} />
        </ScrollArea>
      </div>
    </main>
  );
}
function Tags({ list }: { list: Mode }) {
  const q = useStaff<{ tags: Tag[]; categories: string[] }>("adGetTags", { list }), [open, setOpen] = useState(false), [tag, setTag] = useState<Tag | undefined>(), [gone, setGone] = useState<Tag | null>(null);
  const del = useStaffSave<{ list: Mode; name: string }>("adTagDel", { loading: "Deleting tag...", error: "Failed to delete tag: ", success: "Tag deleted successfully" });
  const chip = (t: Tag) => <LevelTagTags item={t} highContrast disableClick />;
  const buttons = (t: Tag) => (
    <div className="flex items-center gap-1">
      <RowButton tip="Edit tag" icon={Pencil} aria-label={"Edit " + t.name} disabled={del.isPending} onClick={() => { setTag(t); setOpen(true); }} />
      <RowButton tip="Delete tag" icon={Trash} variant="destructive" aria-label={"Delete " + t.name} disabled={del.isPending} onClick={() => setGone(t)} />
    </div>
  );
  return (
    <>
      <div className="flex justify-between py-2"><Button disabled={del.isPending} type="button" onClick={() => { setTag(undefined); setOpen(true); }}><Plus className="w-4 h-4 mr-2" /> Create tag</Button></div>
      <DataTable isLoading={q.isPending} rows={q.data?.tags || []} id={(t) => t.name} noHeadOnMobile
        columns={[{ head: "Name", cell: chip }, { head: "Category", cell: (t) => t.category }, { head: "Description", cell: (t) => <p>{t.description || "No description"}</p> }, { head: "Actions", cell: buttons }]}
        mobileRow={(t) => (
          <div className="bg-background-darker p-2 space-y-2">
            <div className="flex items-center justify-between gap-2">{chip(t)}{buttons(t)}</div>
            <p className="text-sm text-secondary-light">{t.category}</p>
            <p className="text-sm whitespace-pre-wrap wrap-break-word">{t.description || "No description"}</p>
          </div>
        )} />
      <TagSheet key={(tag?.name || "") + open} list={list} tag={tag} categories={q.data?.categories || []} open={open} onOpenChange={setOpen} />
      {gone && <Confirm title="Delete tag" text={'Are you sure you want to delete the tag "' + gone.name + '"? This action cannot be undone.' + (gone.levels ? " It will be taken off " + gone.levels + (gone.levels === 1 ? " level." : " levels.") : "")} button="Delete tag" destructive onClose={() => setGone(null)} onConfirm={() => del.mutate({ list, name: gone.name })} />}
    </>
  );
}
function TagSheet({ open, onOpenChange, list, tag: t, categories }: SheetState & { list: Mode; tag?: Tag; categories: string[] }) {
  const save = useStaffSave<Record<string, unknown>>("adTagSave", { loading: (t ? "Updating" : "Creating") + " tag...", error: "Failed to " + (t ? "update" : "create") + " tag: ", success: "Tag " + (t ? "updated" : "created") + " successfully" }, () => onOpenChange(false));
  const form = useStaffForm({
    formId: t ? "edit-tag-staff" : "new-tag-staff", defaultValues: { name: (t?.name || null) as string | null, category: (t?.category || "Other") as string | null, description: (t?.description || null) as string | null },
    validators: { onChange: z.object({ name: z.string({ error: "Tag name is required." }).trim().min(1, "Tag name is required.").max(40, "Tag names are at most 40 characters.").refine((n) => !/[,<>]/.test(n), "Tag names can't have commas."), category: z.string({ error: "No category selected." }), description: z.string().max(300, "The description is at most 300 characters.").nullable() }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ list, ...(t ? { was: t.name } : {}), name: v.name, category: v.category, description: v.description || "" }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t ? "Edit tag" : "New tag"} sub={<>{t ? "Update this tag" : "Create a tag"}{" "}for the{" "}{list}{" "}list.</>}>
      <FieldsDisabledProvider value={save.isPending}>
        <form id={t ? "edit-tag-staff" : "new-tag-staff"} onSubmit={submits(form)}>
          <div className="flex flex-col gap-4 p-6">
            <form.AppField name="name">{(x) => <x.TextField label="Tag Name" placeholder="Tag name" labelNotes="Tag names must be unique within this list." required />}</form.AppField>
            <form.AppField name="category">{(x) => <x.DropdownField label="Category" classname="w-fit" placeholder="Select category" options={categories} required />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextAreaField label="Description" placeholder="Tag description" classname="w-full" />}</form.AppField>
          </div>
          <SheetFooter><form.AppForm><form.SubscribeButton label={t ? "Save tag" : "Create tag"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
