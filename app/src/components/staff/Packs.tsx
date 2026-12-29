// AREDL's staff windows of the Packs page: "New pack tier", "Edit pack tier", "Create Pack" and "Edit Pack". The Packs page of the panel opens
// the last two as well, where a pack can also be put in another tier. New here: a pack can have a color of its own.
import { useState } from "react";
import { Plus, Trash } from "lucide-react";
import { z } from "zod";
import type { Level } from "../../lib/api";
import { TEXT_SHADOW, tierOf, type Tier } from "../../lib/packs";
import { useLevels, useStaffSave, type StaffLevel } from "../../lib/staff";
import type { Mode } from "../../lib/url";
import { Confirm } from "../SettingsDialog";
import { FieldsDisabledProvider, submits } from "../useAppForm";
import { Button } from "../ui/button";
import { Chips } from "./chips";
import { useStaffForm } from "./form";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "./Sheet";

export type StaffPack = { name: string; tier: string; color: string; description: string; levels: StaffLevel[]; gone: number };
export type Tiers = { classic: Tier[]; platformer: Tier[] };
type PickLevel = Pick<Level, "id" | "name" | "position">;
export const TierTag = ({ tier }: { tier: Pick<Tier, "id" | "name" | "color"> }) => <Chips item={tier} idOf={(t) => t.id} text={(t) => t.name} className="px-2 py-1 font-medium text-secondary-foreground" style={(t) => ({ background: t.color, textShadow: TEXT_SHADOW })} />;
/** a pack in its own color, or in the one of its tier */
export const PackTag = ({ pack: p, tiers }: { pack: Pick<StaffPack, "name" | "tier" | "color">; tiers: Tier[] }) => <TierTag tier={{ id: p.name, name: p.name, color: p.color || tierOf(tiers, p.tier)?.color || "" }} />;
const packName = z.string({ error: "No pack name provided." }).max(60, "Pack names are at most 60 characters."), packText = z.string().max(300, "The description is at most 300 characters.").nullable(), packLevels = z.array(z.any(), { error: "No levels selected." }).min(1, "No levels selected.");
const ids = (l: PickLevel[] | null) => (l || []).map((x) => x.id);

/** `tier`: from the Packs page itself, where the pack stays in that tier (on that list) */
export function PackSheet({ open, onOpenChange, pack: p, tiers, tier: own, list: ownList }: SheetState & { pack?: StaffPack; tiers: Tiers; tier?: Pick<Tier, "id" | "name" | "color">; list?: Mode }) {
  const classic = useLevels("classic"), plat = useLevels("platformer"), [asking, setAsking] = useState(false), done = () => { onOpenChange(false); if (!p) form.reset(); };
  const save = useStaffSave<Record<string, unknown>>("adPackSave", { loading: (p ? "Updating" : "Creating") + " pack...", error: "Failed to " + (p ? "update" : "create") + " pack: ", success: "Pack " + (p ? "updated" : "created") + " successfully" }, done), del = useStaffSave<{ name: string }>("adPackDel", { loading: "Deleting pack...", error: "Failed to delete pack: ", success: "Pack deleted successfully" }, () => onOpenChange(false)), busy = save.isPending || del.isPending;
  const form = useStaffForm({
    formId: (p ? "edit" : "add") + "-pack-staff", defaultValues: { list: (ownList ?? (p?.levels[0]?.platformer ? "platformer" : "classic")) as Mode | null, tier: (own?.id ?? p?.tier ?? null) as string | null, name: (p?.name || null) as string | null, color: (p?.color || null) as string | null, description: (p?.description || null) as string | null, levels: (p?.levels || []) as PickLevel[] | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ list: z.any(), tier: z.string({ error: "No pack tier selected." }), name: packName, color: z.string().nullable(), description: packText, levels: packLevels }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...(p ? { was: p.name } : {}), name: v.name, tier: v.tier, color: v.color || "", description: v.description || "", levels: ids(v.levels) }).catch(() => {}),
  });
  const of = (list: Mode | null) => tiers[list || "classic"];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={p ? "Edit Pack" : "Create Pack"} sub={p ? "Update pack details and included levels." : "Create a new pack. It will be added to the " + (own?.name || "tier you pick") + (own ? " tier afterwards." : " afterwards.")} className="overflow-y-scroll">
      <FieldsDisabledProvider value={busy}>
        <form id={(p ? "edit" : "add") + "-pack-staff"} onSubmit={submits(form)}>
          <SheetFields>
            {own ? <TierTag tier={own} /> : <form.Subscribe selector={(s) => [s.values.name, s.values.tier, s.values.color, s.values.list] as const}>{([name, tier, color, list]) => name && <PackTag tiers={of(list)} pack={{ name, tier: tier || "", color: color || "" }} />}</form.Subscribe>}
            <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder={p ? "Name of the pack" : "Name of the new pack"} />}</form.AppField>
            <form.AppField name="description">{(x) => <x.TextAreaField label="Description" classname="w-xl" placeholder={p ? "Description of the pack" : "Description of the new pack"} />}</form.AppField>
            {!own && (
              <>
                <form.AppField name="list" listeners={{ onChange: ({ value }) => { form.setFieldValue("levels", []); if (!of(value).some((t) => t.id === form.state.values.tier)) form.setFieldValue("tier", null); } }}>{(x) => <x.ListField label="List" required />}</form.AppField>
                <form.Subscribe selector={(s) => s.values.list}>{(list) => <form.AppField name="tier">{(x) => <x.DropdownField label="Tier" classname="w-fit" required options={of(list).map((t) => t.id)} optionsDisplay={of(list).map((t) => t.name)} placeholder="Select a tier" />}</form.AppField>}</form.Subscribe>
              </>
            )}
            {(!own || p) && (
              <form.AppField name="color">
                {(x) => <div className="flex items-end gap-2"><x.ColorField label="Color" labelNotes="Leave empty to use the color of its tier." placeholder="Tier color" />{x.state.value && <Button type="button" variant="ghost" onClick={() => x.handleChange(null)}>Use the tier color</Button>}</div>}
              </form.AppField>
            )}
            <form.Subscribe selector={(s) => s.values.list}>{(list) => <form.AppField name="levels">{(x) => <x.LevelsField levels={list === "platformer" ? plat : classic} label="Levels" required />}</form.AppField>}</form.Subscribe>
          </SheetFields>
          <SheetFooter>
            {p ? (
              <div className="flex flex-col w-full gap-2">
                <form.AppForm><form.SubscribeButton label="Edit Pack" classname="w-full" /></form.AppForm>
                <Button disabled={busy} variant="destructive" type="button" className="w-1/3 self-end" onClick={() => setAsking(true)}><Trash className="h-8 w-8" /> Delete pack</Button>
              </div>
            ) : <form.AppForm><form.SubscribeButton label="Create Pack" classname="w-11/12" /></form.AppForm>}
          </SheetFooter>
        </form>
        {asking && p && <Confirm title="Delete Pack" text="Are you sure you want to delete this pack? This action cannot be undone." button="Delete Pack" destructive onClose={() => setAsking(false)} onConfirm={() => del.mutate({ name: p.name })} />}
      </FieldsDisabledProvider>
    </Sheet>
  );
}

const tierName = z.string({ error: "No tier name provided." }).max(100, "Tier names are at most 100 characters."), tierColor = z.string({ error: "No tier color selected." }), tierPlace = z.number({ error: "No placement order provided." }).min(1, "The placement order has to be at least 1.");
const LABELS = { name: "Name of the tier", color: "Color of the tier", placement: "Position of the tier among other tiers" };
/** "Edit pack tier", with the button for a new pack in it */
export function EditTier({ open, onOpenChange, tier: t, list, tiers }: SheetState & { tier: Tier; list: Mode; tiers: Tiers }) {
  const [adding, setAdding] = useState(false), [asking, setAsking] = useState(false), done = () => onOpenChange(false);
  const save = useStaffSave<Record<string, unknown>>("adTierSave", { loading: "Updating pack tier...", error: "Failed to update pack tier: ", success: "Pack tier updated successfully" }, done), del = useStaffSave<Record<string, unknown>>("adTierDel", { loading: "Deleting pack tier...", error: "Failed to delete pack tier: ", success: "Pack tier deleted successfully" }, done), busy = save.isPending || del.isPending;
  const form = useStaffForm({
    formId: "edit-packtier-staff", defaultValues: { name: t.name as string | null, color: t.color as string | null, placement: t.placement as number | null },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ name: tierName, color: tierColor, placement: tierPlace }) as never },
    onSubmit: ({ value }) => save.mutateAsync({ ...value, id: t.id, list }).catch(() => {}),
  });
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title="Edit pack tier" sub="Update pack tier information, create a new pack, or delete this tier." className="overflow-y-scroll">
        <FieldsDisabledProvider value={busy}>
          <form id="edit-packtier-staff" onSubmit={submits(form)}>
            <SheetFields>
              <form.AppField name="name">{(x) => <x.TextField label="Name" required placeholder={LABELS.name} />}</form.AppField>
              <form.AppField name="color">{(x) => <x.ColorField label="Color" required placeholder={LABELS.color} />}</form.AppField>
              <form.AppField name="placement">{(x) => <x.NumberField label="Placement order" required placeholder={LABELS.placement} />}</form.AppField>
            </SheetFields>
            <SheetFooter className="justify-center sm:justify-end">
              <div className="flex flex-col w-full gap-2">
                <form.AppForm><form.SubscribeButton label="Edit pack tier" /></form.AppForm>
                <div className="flex w-full gap-1">
                  <Button disabled={busy} type="button" className="bg-confirm hover:bg-confirm w-2/3" onClick={() => setAdding(true)}><Plus className="mr-2" />Add Pack</Button>
                  <Button disabled={busy} type="button" variant="destructive" className="bg-destructive hover:bg-destructive w-1/3" onClick={() => setAsking(true)}><Trash className="mr-2" />Delete Tier</Button>
                </div>
              </div>
            </SheetFooter>
          </form>
        </FieldsDisabledProvider>
      </Sheet>
      <PackSheet open={adding} onOpenChange={setAdding} tier={t} list={list} tiers={tiers} />
      {asking && <Confirm title="Delete Pack Tier" text={"Are you sure you want to delete the " + t.name + "? This action cannot be undone."} button="Delete" destructive onClose={() => setAsking(false)} onConfirm={() => del.mutate({ id: t.id, list })} />}
    </>
  );
}
/** "New pack tier": the tier and its first pack */
export function NewTier({ open, onOpenChange, list }: SheetState & { list: Mode }) {
  const levels = useLevels(list), save = useStaffSave<Record<string, unknown>>("adTierSave", { loading: "Creating pack tier...", error: "Failed to create pack tier: ", success: "Pack tier created successfully" }, () => { onOpenChange(false); form.reset(); });
  const form = useStaffForm({
    formId: "add-packtier-staff", defaultValues: { tier: { name: null as string | null, color: null as string | null, placement: null as number | null }, pack: { name: null as string | null, description: null as string | null, levels: null as PickLevel[] | null } },
    validators: { onChangeAsyncDebounceMs: 500, onChange: z.object({ tier: z.object({ name: tierName, color: tierColor, placement: tierPlace }), pack: z.object({ name: packName, description: packText, levels: packLevels }) }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ ...v.tier, list, pack: { name: v.pack.name, description: v.pack.description || "", levels: ids(v.pack.levels) } }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New pack tier" sub="Create a new pack tier. You will be able to add packs to it afterwards." className="overflow-y-scroll">
      <FieldsDisabledProvider value={save.isPending}>
        <form id="add-packtier-staff" onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="tier.name">{(x) => <x.TextField label="Name" required placeholder={LABELS.name} />}</form.AppField>
            <form.AppField name="tier.color">{(x) => <x.ColorField label="Color" required />}</form.AppField>
            <form.AppField name="tier.placement">{(x) => <x.NumberField label="Placement order" required placeholder={LABELS.placement} />}</form.AppField>
          </SheetFields>
          <h3 className="text-xl font-semibold ml-4 mt-4">Pack Information</h3>
          <p className="text-sm text-secondary-light ml-4 mt-1">This will add a new pack within this tier after it has been created.</p>
          <SheetFields>
            <form.AppField name="pack.name">{(x) => <x.TextField label="Name" required placeholder="Name of the new pack" />}</form.AppField>
            <form.AppField name="pack.description">{(x) => <x.TextAreaField label="Description" classname="w-xl" placeholder="Description of the new pack" />}</form.AppField>
            <form.AppField name="pack.levels">{(x) => <x.LevelsField levels={levels} label="Levels" required />}</form.AppField>
          </SheetFields>
          <SheetFooter className="justify-center sm:justify-end"><div className="flex flex-col w-full gap-2"><form.AppForm><form.SubscribeButton label="Create pack tier" /></form.AppForm></div></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
