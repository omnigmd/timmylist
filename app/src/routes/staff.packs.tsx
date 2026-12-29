import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { useUrl, text, type Mode } from "../lib/url";
import { useLevels, useStaff, useStaffSave, type StaffLevel } from "../lib/staff";
import type { Level } from "../lib/api";
import { TEXT_SHADOW, TIERS, tierOf } from "../lib/packs";
import { Pager } from "../components/Picker";
import { Confirm } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { LevelTags } from "../components/staff/chips";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// The packs, with AREDL's "Create Pack" and "Edit Pack" windows. The tiers are AREDL's, and a pack can have its own color.
export const Route = createFileRoute("/staff/packs")({ component: PacksPage });
type Pack = { name: string; tier: string; color: string; description: string; levels: StaffLevel[]; gone: number };
type Filters = { name_filter: string | null; tier: string | null };
const DEF: Filters = { name_filter: null, tier: null }, NAMES = TIERS.map((t) => t.label.replace(" Tier", ""));
const Chip = ({ pack: p }: { pack: Pick<Pack, "name" | "tier" | "color"> }) => <div className="rounded-sm px-2 py-1 w-fit text-secondary-foreground font-medium" style={{ background: p.color || tierOf(p.tier).bg, textShadow: TEXT_SHADOW }}><p>{p.name}</p></div>;

function PacksPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]"><h1 className="text-secondary-foreground">Packs</h1><Packs /></ScrollArea>
      </div>
    </main>
  );
}
function Packs() {
  const q = useStaff<{ packs: Pack[] }>("adGetPacks"), all = q.data?.packs || [], f = useFilters("packs-filters", DEF), F = f.filters, [creating, setCreating] = useState(false), [edit, setEdit] = useUrl<string | null>("edit", null, text(60)), [gone, setGone] = useState<Pack | null>(null);
  const found = useMemo(() => all.map((p, i) => ({ ...p, i })).filter((p) => (!F.name_filter || (p.name + " " + p.levels.map((l) => l.name).join(" ")).toLowerCase().includes(String(F.name_filter).toLowerCase())) && (!F.tier || p.tier === F.tier)), [all, F.name_filter, F.tier]), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const del = useStaffSave<{ name: string }>("adPackDel", { loading: "Deleting pack...", error: "Failed to delete pack: ", success: "Pack deleted successfully" }), move = useStaffSave<{ name: string; to: number }>("adPackMove", { loading: "Moving pack...", error: "Failed to move pack: ", success: "Pack moved successfully" }), busy = del.isPending || move.isPending;
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } }), one = all.find((x) => x.name.toLowerCase() === (edit || "").toLowerCase());
  const buttons = (x: Pack & { i: number }) => (
    <div className="flex items-center gap-1">
      <RowButton tip="Edit pack" icon={Pencil} disabled={busy} onClick={() => setEdit(x.name)} />
      <RowButton tip="Move up" icon={ArrowUp} disabled={busy || x.i === 0} onClick={() => move.mutate({ name: x.name, to: x.i - 1 })} /><RowButton tip="Move down" icon={ArrowDown} disabled={busy || x.i === all.length - 1} onClick={() => move.mutate({ name: x.name, to: x.i + 1 })} />
      <NewTabButton to={{ to: "/packs/$id", params: { id: x.name }, search: (x.levels[0]?.platformer ? { list: "platformer" } : {}) as never }} />
      <RowButton tip="Delete pack" icon={Trash} variant="destructive" disabled={busy} onClick={() => setGone(x)} />
    </div>
  );
  return (
    <>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}>
        <form.AppField name="name_filter">{(x) => <x.TextField label="Name" placeholder="Filter by name" />}</form.AppField>
        <form.AppField name="tier">{(x) => <x.DropdownField label="Tier" placeholder="All" allowNull options={TIERS.map((t) => t.key)} optionsDisplay={NAMES} />}</form.AppField>
      </FilterBar>
      <div className="flex flex-wrap justify-between gap-y-2 py-2"><Button disabled={busy} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create pack</Button>{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(x) => x.name} onRow={(x) => setEdit(x.name)} noHeadOnMobile
        columns={[
          { head: "Name", cell: (x) => <Chip pack={x} /> }, { head: "Tier", cell: (x) => tierOf(x.tier).label.replace(" Tier", "") }, { head: "Levels", cell: (x) => <LevelTags items={x.levels} highContrast /> }, { head: "Description", cell: (x) => x.description || "No description" }, { head: "", cell: buttons },
        ]}
        mobileRow={(x) => (
          <div className="bg-background-darker p-2 space-y-2">
            <div className="flex items-center justify-between gap-2"><Chip pack={x} />{buttons(x)}</div><p className="text-xs">{tierOf(x.tier).label}</p><LevelTags items={x.levels} highContrast />{x.description && <p className="text-xs text-secondary-light">{x.description}</p>}
          </div>
        )} />
      <div className="py-2">{pager}</div>
      <PackSheet open={creating} onOpenChange={setCreating} />
      <PackSheet key={one?.name || "none"} open={!!one} onOpenChange={(v) => { if (!v) setEdit(null); }} pack={one} />
      {gone && <Confirm title="Delete Pack" text="Are you sure you want to delete this pack? This action cannot be undone." button="Delete Pack" destructive onClose={() => setGone(null)} onConfirm={() => del.mutate({ name: gone.name })} />}
    </>
  );
}
function PackSheet({ open, onOpenChange, pack: p }: SheetState & { pack?: Pack }) {
  const classic = useLevels("classic"), plat = useLevels("platformer"), [asking, setAsking] = useState(false), done = () => { onOpenChange(false); if (!p) form.reset(); };
  const save = useStaffSave<Record<string, unknown>>("adPackSave", { loading: (p ? "Updating" : "Creating") + " pack...", error: "Failed to " + (p ? "update" : "create") + " pack: ", success: "Pack " + (p ? "updated" : "created") + " successfully" }, done), del = useStaffSave<{ name: string }>("adPackDel", { loading: "Deleting pack...", error: "Failed to delete pack: ", success: "Pack deleted successfully" }, () => onOpenChange(false)), busy = save.isPending || del.isPending;
  const levels = (list: Mode) => (list === "platformer" ? plat : classic);
  const form = useStaffForm({
    formId: (p ? "edit" : "add") + "-pack-staff", defaultValues: { list: (p?.levels[0]?.platformer ? "platformer" : "classic") as Mode | null, tier: (p?.tier || null) as string | null, name: (p?.name || null) as string | null, color: (p?.color || null) as string | null, description: (p?.description || null) as string | null, levels: (p?.levels || []) as Pick<Level, "id" | "name" | "position">[] | null },
    validators: { onChange: z.object({ list: z.any(), tier: z.string({ error: "No pack tier selected." }), name: z.string({ error: "No pack name provided." }).max(60, "Pack names are at most 60 characters."), color: z.string().nullable(), description: z.string().max(300, "The description is at most 300 characters.").nullable(), levels: z.array(z.any(), { error: "No levels selected." }).min(1, "No levels selected.") }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(p ? { was: p.name } : {}), name: v.name, tier: v.tier, color: v.color || "", description: v.description || "", levels: (v.levels || []).map((l) => l.id) }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={p ? "Edit Pack" : "Create Pack"} sub={p ? "Update pack details and included levels." : "Create a new pack. It will be added to the tier you pick afterwards."} className="overflow-y-scroll">
      <FieldsDisabledProvider value={busy}>
        <form id={(p ? "edit" : "add") + "-pack-staff"} onSubmit={submits(form)}>
          <SheetFields>
            <form.Subscribe selector={(s) => [s.values.name, s.values.tier, s.values.color] as const}>{([name, tier, color]) => name && <Chip pack={{ name, tier: tier || "iron", color: color || "" }} />}</form.Subscribe>
            <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder={p ? "Name of the pack" : "Name of the new pack"} />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextAreaField label="Description" classname="w-lg max-w-full" placeholder={p ? "Description of the pack" : "Description of the new pack"} />}</form.AppField>
            <form.AppField name="tier">{(x) => <x.DropdownField label="Tier" classname="w-fit" required options={TIERS.map((t) => t.key)} optionsDisplay={NAMES} placeholder="Select a tier" />}</form.AppField>
            <form.AppField name="color">
              {(x) => <div className="flex items-end gap-2"><x.ColorField label="Color" labelNotes="Leave empty to use the color of its tier." placeholder="Tier color" />{x.state.value && <Button type="button" variant="ghost" onClick={() => x.handleChange(null)}>Use the tier color</Button>}</div>}
            </form.AppField>
            <form.AppField name="list" listeners={{ onChange: () => form.setFieldValue("levels", []) }}>{(x) => <x.ListField label="List" required />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.list}>{(list) => <form.AppField name="levels">{(x) => <x.LevelsField levels={levels(list || "classic")} label="Levels" required />}</form.AppField>}</form.Subscribe>
          </SheetFields>
          <SheetFooter>
            <div className="flex flex-col w-full gap-2">
              <form.AppForm><form.SubscribeButton label={p ? "Edit Pack" : "Create Pack"} classname="w-full" /></form.AppForm>
              {p && <Button disabled={busy} variant="destructive" type="button" onClick={() => setAsking(true)}><Trash /> Delete Pack</Button>}
            </div>
          </SheetFooter>
        </form>
        {asking && p && <Confirm title="Delete Pack" text="Are you sure you want to delete this pack? This action cannot be undone." button="Delete Pack" destructive onClose={() => setAsking(false)} onConfirm={() => del.mutate({ name: p.name })} />}
      </FieldsDisabledProvider>
    </Sheet>
  );
}
