import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash } from "lucide-react";
import { useUrl, text } from "../lib/url";
import { useScope, useStaff, useStaffSave } from "../lib/staff";
import { tierOf } from "../lib/packs";
import { Pager } from "../components/Picker";
import { Confirm } from "../components/SettingsDialog";
import { useStaffForm } from "../components/staff/form";
import { LevelTags } from "../components/staff/chips";
import { PackSheet, PackTag, type StaffPack as Pack, type Tiers } from "../components/staff/Packs";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// All packs of both lists, with AREDL's "Create Pack" and "Edit Pack" windows. The tiers are changed on the Packs page itself, like on AREDL.
export const Route = createFileRoute("/staff/packs")({ component: PacksPage });
type Filters = { name_filter: string | null; tier: string | null };
const DEF: Filters = { name_filter: null, tier: null }, NONE: Tiers = { classic: [], platformer: [] };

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
  const q = useStaff<{ packs: Pack[]; tiers: Tiers }>("adGetPacks"), all = q.data?.packs || [], tiers = q.data?.tiers || NONE, may = useScope().hasScope("pack_modify"), f = useFilters("packs-filters", DEF), F = f.filters, [creating, setCreating] = useState(false), [edit, setEdit] = useUrl<string | null>("edit", null, text(60)), [gone, setGone] = useState<Pack | null>(null);
  const on = (x: Pack) => tiers[x.levels[0]?.platformer ? "platformer" : "classic"], tierName = (x: Pack) => tierOf(on(x), x.tier)?.name || "", names = [...new Set([...tiers.classic, ...tiers.platformer].map((t) => t.name))];
  const found = useMemo(() => all.map((p, i) => ({ ...p, i })).filter((p) => (!F.name_filter || (p.name + " " + p.levels.map((l) => l.name).join(" ")).toLowerCase().includes(String(F.name_filter).toLowerCase())) && (!F.tier || tierName(p) === F.tier)), [q.data, F.name_filter, F.tier]), p = paged(found, f.page, 20), pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />; // eslint-disable-line react-hooks/exhaustive-deps
  const del = useStaffSave<{ name: string }>("adPackDel", { loading: "Deleting pack...", error: "Failed to delete pack: ", success: "Pack deleted successfully" }), move = useStaffSave<{ name: string; to: number }>("adPackMove", { loading: "Moving pack...", error: "Failed to move pack: ", success: "Pack moved successfully" }), busy = !may || del.isPending || move.isPending;
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } }), one = may ? all.find((x) => x.name.toLowerCase() === (edit || "").toLowerCase()) : undefined;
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
        <form.AppField name="tier">{(x) => <x.DropdownField label="Tier" placeholder="All" allowNull options={names} />}</form.AppField>
      </FilterBar>
      <div className="flex flex-wrap justify-between gap-y-2 py-2"><Button disabled={busy} onClick={() => setCreating(true)}><Plus className="w-4 h-4 mr-2" /> Create pack</Button>{pager}</div>
      <DataTable isLoading={q.isPending} rows={p.rows} id={(x) => x.name} onRow={(x) => setEdit(x.name)} noHeadOnMobile
        columns={[
          { head: "Name", cell: (x) => <PackTag pack={x} tiers={on(x)} /> }, { head: "Tier", cell: tierName }, { head: "Levels", cell: (x) => <LevelTags items={x.levels} highContrast /> }, { head: "Description", cell: (x) => x.description || "No description" }, { head: "", cell: buttons },
        ]}
        mobileRow={(x) => (
          <div className="bg-background-darker p-2 space-y-2">
            <div className="flex items-center justify-between gap-2"><PackTag pack={x} tiers={on(x)} />{buttons(x)}</div><p className="text-xs">{tierName(x)}</p><LevelTags items={x.levels} highContrast />{x.description && <p className="text-xs text-secondary-light">{x.description}</p>}
          </div>
        )} />
      <div className="py-2">{pager}</div>
      {q.data && <PackSheet open={creating} onOpenChange={setCreating} tiers={tiers} />}
      <PackSheet key={one?.name || "none"} open={!!one} onOpenChange={(v) => { if (!v) setEdit(null); }} pack={one} tiers={tiers} />
      {gone && <Confirm title="Delete Pack" text="Are you sure you want to delete this pack? This action cannot be undone." button="Delete Pack" destructive onClose={() => setGone(null)} onConfirm={() => del.mutate({ name: gone.name })} />}
    </>
  );
}
