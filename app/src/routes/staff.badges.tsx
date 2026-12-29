import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash } from "lucide-react";
import { z } from "zod";
import { oneOf, useUrl } from "../lib/url";
import { day, useStaff, useStaffSave, type StaffUser } from "../lib/staff";
import { PickedAvatar } from "../components/Avatar";
import { Tabs } from "../components/aredl";
import { Pager } from "../components/Picker";
import { Confirm, Tip } from "../components/SettingsDialog";
import { FieldsDisabledProvider, submits } from "../components/useAppForm";
import { useStaffForm } from "../components/staff/form";
import { UserTags } from "../components/staff/chips";
import { FilterBar, NewTabButton, RowButton, paged, useFilters } from "../components/staff/parts";
import { Sheet, SheetFields, SheetFooter, type SheetState } from "../components/staff/Sheet";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll";
import { DataTable } from "../components/ui/table";

// Badges staff give by hand. Every other badge is earned: the list works those out by itself.
export const Route = createFileRoute("/staff/badges")({ component: BadgesPage });
type Badge = { code: string; section: "single" | "global" | "tags"; tiers: { title: string; description: string; icon: string }[] };
type Grant = { name: string; code: string; tier: number; t: number; by: string };
type Answer = { grants: Grant[]; catalog: Badge[] };
type Filters = { name_filter: string | null; category: string | null };
const DEF: Filters = { name_filter: null, category: null }, SECTIONS = ["single", "global", "tags"], NAMES = ["Single", "Global", "Tags"], ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const section = (s: string) => NAMES[SECTIONS.indexOf(s)] || s;
const Icon = ({ src, title }: { src: string; title: string }) => <img src={src} alt="" title={title} className="size-10 object-contain" />;

function BadgesPage() {
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col p-4 gap-4 size-full bg-background-dark rounded-2xl">
        <ScrollArea className="w-full lg:h-[calc(100vh-150px)]"><Badges /></ScrollArea>
      </div>
    </main>
  );
}
function Badges() {
  const q = useStaff<Answer>("adGetBadges"), [tab, setTab] = useUrl<"given" | "all">("tab", "given", oneOf("given", "all")), f = useFilters("badges-filters", DEF), F = f.filters, [open, setOpen] = useState(false), [edit, setEdit] = useState<{ user?: string; code?: string; tier?: number } | null>(null), [gone, setGone] = useState<Grant | null>(null);
  const catalog = q.data?.catalog || [], of = useMemo(() => new Map(catalog.map((b) => [b.code, b])), [catalog]), t = String(F.name_filter || "").toLowerCase(), info = (g: Grant) => of.get(g.code)?.tiers[g.tier] || { title: g.code, description: "", icon: "" };
  const given = (q.data?.grants || []).filter((g) => of.has(g.code) && (!t || (g.name + " " + info(g).title).toLowerCase().includes(t)) && (!F.category || of.get(g.code)!.section === F.category)), all = catalog.filter((b) => (!t || b.tiers.some((x) => x.title.toLowerCase().includes(t))) && (!F.category || b.section === F.category));
  const p1 = paged(given, f.page, 20), p2 = paged(all, f.page, 20), p = tab === "given" ? p1 : p2, pager = <Pager page={p.page} pages={p.pages} setPage={f.setPage} />;
  const del = useStaffSave<{ name: string; code: string }>("adBadgeDel", { loading: "Taking the badge away...", error: "Failed to take the badge away: ", success: "Badge taken away successfully" });
  const form = useStaffForm({ defaultValues: F, listeners: { onChange: ({ formApi }) => f.set(formApi.state.values), onChangeDebounceMs: 500 } }), give = (e: typeof edit) => { setEdit(e); setOpen(true); };
  const name = (x: { title: string; icon: string }, sub?: string) => <div className="flex items-center gap-2"><Icon src={x.icon} title={x.title} /><div className="flex flex-col"><p className="font-medium">{x.title}</p>{sub && <p className="text-xs text-secondary-light">{sub}</p>}</div></div>;
  const buttons = (g: Grant) => (
    <div className="flex items-center gap-1">
      <RowButton tip="Edit badge" icon={Pencil} disabled={del.isPending} onClick={() => give({ user: g.name, code: g.code, tier: g.tier })} />
      <NewTabButton to={{ to: "/profile/user/$name", params: { name: g.name } }} />
      <RowButton tip="Take away badge" icon={Trash} variant="destructive" disabled={del.isPending} onClick={() => setGone(g)} />
    </div>
  );
  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center"><h1 className="text-secondary-foreground">Badges</h1><Tabs tabs={[{ value: "given", label: "Given badges" }, { value: "all", label: "All badges" }]} value={tab} onChange={(v) => setTab(v, { page: undefined })} /></div>
      <FilterBar onReset={() => { f.reset(); form.reset(DEF); }}>
        <form.AppField name="name_filter">{(x) => <x.TextField label="Name" placeholder={tab === "given" ? "Filter by player or badge" : "Filter by name"} />}</form.AppField>
        <form.AppField name="category">{(x) => <x.DropdownField label="Category" placeholder="All" allowNull options={SECTIONS} optionsDisplay={NAMES} />}</form.AppField>
      </FilterBar>
      <div className="flex flex-wrap justify-between gap-y-2 py-2"><Button disabled={del.isPending} onClick={() => give(null)}><Plus className="w-4 h-4 mr-2" /> Give badge</Button>{pager}</div>
      {tab === "given" ? (
        <DataTable isLoading={q.isPending} rows={p1.rows} id={(g) => g.name + g.code} noHeadOnMobile
          columns={[
            { head: "User", cell: (g) => <div className="flex items-center gap-2"><PickedAvatar name={g.name} className="size-9 mr-1" /><p>{g.name}</p></div> }, { head: "Badge", cell: (g) => name(info(g), (of.get(g.code)?.tiers.length || 1) > 1 ? "Tier " + ROMAN[g.tier] : undefined) }, { head: "Category", cell: (g) => section(of.get(g.code)?.section || "") },
            { head: "Description", cell: (g) => <p className="max-w-80">{info(g).description}</p> }, { head: "Given on", cell: (g) => day(g.t) }, { head: "Given by", cell: (g) => (g.by ? <UserTags highContrast item={{ name: g.by }} /> : "Unknown") }, { head: "", cell: buttons },
          ]}
          mobileRow={(g) => <div className="bg-background-darker p-2 space-y-1"><div className="flex items-center justify-between gap-2">{name(info(g), g.name)}{buttons(g)}</div><p className="text-xs text-secondary-light">{info(g).description}</p><p className="text-right text-secondary-light text-xs">Given on {day(g.t)}</p></div>} />
      ) : (
        <DataTable isLoading={q.isPending} rows={p2.rows} id={(b) => b.code} noHeadOnMobile
          columns={[
            { head: "Badge", cell: (b) => name(b.tiers[0], b.tiers.length > 1 ? "to " + b.tiers[b.tiers.length - 1].title : undefined) }, { head: "Category", cell: (b) => section(b.section) },
            { head: "Tiers", cell: (b) => <div className="flex flex-wrap gap-1 max-w-80">{b.tiers.map((x, i) => <Tip key={i} text={x.title + ": " + x.description} side="top"><img src={x.icon} alt={x.title} className="size-8 object-contain" /></Tip>)}</div> },
            { head: "Given", cell: (b) => (q.data?.grants || []).filter((g) => g.code === b.code).length }, { head: "", cell: (b) => <RowButton tip="Give this badge" icon={Plus} onClick={() => give({ code: b.code })} /> },
          ]}
          mobileRow={(b) => <div className="bg-background-darker p-2 flex items-center justify-between gap-2">{name(b.tiers[0], section(b.section) + (b.tiers.length > 1 ? ", " + b.tiers.length + " tiers" : ""))}<RowButton tip="Give this badge" icon={Plus} onClick={() => give({ code: b.code })} /></div>} />
      )}
      <div className="py-2">{pager}</div>
      <GiveSheet key={JSON.stringify(edit) + open} open={open} onOpenChange={setOpen} from={edit} catalog={catalog} />
      {gone && <Confirm title="Take away badge" text={"Are you sure you want to take " + info(gone).title + " away from " + gone.name + "? They keep it only if they earn it on their own."} destructive onClose={() => setGone(null)} onConfirm={() => del.mutate({ name: gone.name, code: gone.code })} />}
    </>
  );
}
function GiveSheet({ open, onOpenChange, from, catalog }: SheetState & { from: { user?: string; code?: string; tier?: number } | null; catalog: Badge[] }) {
  const save = useStaffSave<Record<string, unknown>>("adBadgeSave", { loading: "Giving the badge...", error: "Failed to give the badge: ", success: "Badge given successfully" }, () => onOpenChange(false)), by = (code: string | null) => catalog.find((b) => b.code === code);
  const form = useStaffForm({
    formId: "give-badge-staff", defaultValues: { user: (from?.user ? { name: from.user } : null) as StaffUser | null, code: (from?.code || null) as string | null, tier: (from?.tier ?? 0) as number | null },
    validators: { onChange: z.object({ user: z.custom((u) => !!u, "No user selected."), code: z.string({ error: "No badge selected." }), tier: z.number().nullable() }) as never },
    onSubmit: ({ value: v }) => save.mutateAsync({ name: v.user!.name, code: v.code, tier: v.tier || 0 }).catch(() => {}),
  });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={from?.user ? "Edit badge" : "Give badge"} sub="Pick a player and a badge. A badge with tiers is given up to the tier you pick. Admins have every badge.">
      <FieldsDisabledProvider value={save.isPending}>
        <form id="give-badge-staff" onSubmit={submits(form)}>
          <SheetFields>
            <form.AppField name="user">{(x) => <x.UserField label="User" required placeholder="Select a user" tagOptions={{ showFullName: true }} />}</form.AppField>
            <form.AppField name="code" listeners={{ onChange: () => form.setFieldValue("tier", 0) }}>{(x) => <x.DropdownField label="Badge" required classname="w-fit" options={catalog.map((b) => b.code)} optionsDisplay={catalog.map((b) => b.tiers[0].title + (b.tiers.length > 1 ? " (" + b.tiers.length + " tiers)" : ""))} placeholder="Select a badge" />}</form.AppField>
            <form.Subscribe selector={(s) => s.values.code}>{(code) => (by(code)?.tiers.length || 0) > 1 && <form.AppField name="tier">{(x) => <x.DropdownField label="Up to tier" required classname="w-fit" options={by(code)!.tiers.map((_, i) => i)} optionsDisplay={by(code)!.tiers.map((t, i) => ROMAN[i] + ". " + t.title)} placeholder="Select a tier" />}</form.AppField>}</form.Subscribe>
            <form.Subscribe selector={(s) => [s.values.code, s.values.tier] as const}>{([code, tier]) => { const t = by(code)?.tiers[tier || 0]; return t && <div className="flex items-center gap-3 bg-background-dark rounded-xl p-3"><img src={t.icon} alt="" className="size-16 object-contain" /><div><h3 className="font-semibold">{t.title}</h3><p className="text-secondary-light">{t.description}</p></div></div>; }}</form.Subscribe>
          </SheetFields>
          <SheetFooter><form.AppForm><form.SubscribeButton label={from?.user ? "Edit badge" : "Give badge"} classname="w-11/12" /></form.AppForm></SheetFooter>
        </form>
      </FieldsDisabledProvider>
    </Sheet>
  );
}
