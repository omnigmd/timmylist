import { ScrollView } from "../components/ui/scroll";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import clsx from "clsx";
import { Tooltip } from "radix-ui";

const PACK_TIP = "z-50 overflow-hidden rounded-md border py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 px-3 bg-background-light border-none";
import { useAuth } from "../lib/auth";
import { BTN_PRIMARY, BTN_SECONDARY, CheckBox, Dialog, H3, Radios, SortArrow } from "../components/SettingsDialog";
import { Funnel, SquarePlus, X } from "lucide-react";
import { get, type Pack } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";
import { text, useList, useUrl } from "../lib/url";
import { centerIn, slideToInfo } from "../lib/ui";
import { NotFoundInline } from "../components/NotFound";
import { Picker } from "../components/Picker";
import { TIERS, packSlug } from "../lib/packs";

export type PackFull = Pack & { color?: string | null; description?: string | null; victors: { name: string; country: string; finished_at: string | null }[] };

export const Route = createFileRoute("/packs")({
  loader: () => get<PackFull[]>("/packs"),
  head: () => ({ meta: [{ title: "Packs" }] }),
  component: Packs,
});

/** The levels the signed-in player has beaten (null when signed out). */
export function useDone() {
  const A = useAuth();
  const [done, setDone] = useState<Set<string> | null>(null);
  useEffect(() => {
    const n = A.profile?.username; if (!n) { setDone(null); return; }
    get<{ records: { level: { id: number | string } | null }[] }>("/users/" + encodeURIComponent(n) + "?list=all").then((u) => setDone(new Set(u.records.map((r) => String(r.level?.id)))), () => setDone(null));
  }, [A.profile?.username]);
  return done;
}

function Progress({ pct, height, on }: { pct: number; height: number; on?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded shrink-0 bg-secondary-light" role="progressbar" aria-valuenow={Math.round(pct)} style={{ width: "100%", height }}>
      <div className={clsx("block", on ? "bg-primary-foreground" : "bg-primary")} style={{ width: pct + "%", height: "100%", transition: "width 500ms ease, background-color 150ms ease" }} />
    </div>
  );
}
export { Progress };

type PackOpts = { sort: "name" | "points"; desc: boolean; progress: boolean; include: string[]; exclude: string[] };
const PACK_DEFAULT: PackOpts = { sort: "name", desc: false, progress: false, include: [], exclude: [] };
const packOpts = (v: unknown): PackOpts | undefined => {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Partial<PackOpts>, ids = (a: unknown) => (Array.isArray(a) ? a.map(String) : []);
  return { sort: o.sort === "points" ? "points" : "name", desc: o.desc === true, progress: o.progress === true, include: ids(o.include), exclude: ids(o.exclude) };
};

// AREDL's "Packs Search Settings" window: sort, a progress filter, and levels a pack must (or must not) have
function PackSettings({ packs, value, onApply, onClose }: { packs: Pack[]; value: PackOpts; onApply: (o: PackOpts) => void; onClose: () => void }) {
  const [o, setO] = useState(value);
  const [adding, setAdding] = useState(false);
  const levels = useMemo(() => { const m = new Map<string, string>(); packs.forEach((p) => p.levels.forEach((l) => m.set(String(l.id), l.name))); return [...m].sort((a, b) => a[1].localeCompare(b[1])); }, [packs]);
  // AREDL's PackLevelsSelector: green = the pack must have it, red = must not; a click switches, the X removes it
  const put = (id: string, v?: boolean) => setO((p) => ({ ...p, include: v ? (p.include.includes(id) ? p.include : [...p.include, id]) : p.include.filter((x) => x !== id), exclude: v === false ? [...p.exclude, id] : p.exclude.filter((x) => x !== id) }));
  const chip = (id: string, inc: boolean) => (
    <button key={id} type="button" onClick={() => put(id, !inc)} className={"flex gap-2 items-center px-2 py-1 text-sm font-medium rounded cursor-pointer transition-colors " + (inc ? "bg-confirm text-secondary-foreground hover:bg-confirm-transparent" : "bg-destructive text-secondary-foreground hover:bg-destructive-transparent")}>
      {levels.find((l) => l[0] === id)?.[1]}
      <X aria-label="Remove" className={"h-4 w-4 rounded-full p-px hover:bg-secondary-foreground transition-colors cursor-pointer " + (inc ? "hover:text-confirm" : "hover:text-destructive")} onClick={(e) => { e.stopPropagation(); put(id); }} />
    </button>
  );
  return (
    <Dialog title="Packs Search Settings" sub="Sort and filter options for packs." onClose={onClose}
      footer={<><button type="button" className={BTN_PRIMARY} onClick={() => onApply(o)}>Apply</button><button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button></>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 className={H3}>Sort Type <SortArrow desc={o.desc} onClick={() => setO({ ...o, desc: !o.desc })} /></h3>
          <Radios className="flex flex-col gap-2 bg-background-dark lg:h-[30vh] p-4 rounded-xl" value={o.sort} onChange={(k) => setO({ ...o, sort: k })} options={[["name", "Pack Name"], ["points", "Points awarded"]] as const} />
        </div>
        <div className="md:col-span-2">
          <h3 className={H3 + " "}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[30vh]">
            <div className="relative flex min-h-0 flex-col overflow-hidden h-full px-3">
              <CheckBox className="min-h-12" checked={o.progress} onChange={(v) => setO({ ...o, progress: v })} label="Only show packs on which you have progress" />
            </div>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H3}>Include/Exclude Levels</h3>
          <div className="bg-background-dark h-[30vh] rounded-lg p-4 w-full">
            <ScrollView root="relative flex flex-col overflow-hidden h-full" className="min-h-0 flex-1 px-3 w-full">
              <div className="flex items-center flex-wrap gap-2">
                {o.include.map((id) => chip(id, true))}
                {o.exclude.map((id) => chip(id, false))}
                <SquarePlus size={24} role="button" aria-label="Add levels" className="transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer" onClick={() => setAdding(true)} />
                {adding && <Picker multi title="Select Levels" head="Level" value="" items={levels.map(([key, label]) => ({ key, label }))} onClose={() => setAdding(false)} onSave={(v) => { v.split(",").filter(Boolean).forEach((id) => put(id, true)); setAdding(false); }} />}
              </div>
            </ScrollView>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function Packs() {
  const packs = Route.useLoaderData();
  const params = useParams({ strict: false }) as { id?: string };
  const [mode] = useList(), nav = useNavigate();
  const [q, setQ] = useUrl("search", "", text());
  const [filter, setFilter] = useState(false);
  const [opt, setOpt] = useUrl<PackOpts>("filters", PACK_DEFAULT, packOpts);
  const done = useDone();
  // AREDL scrolls its lists to the open pack
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => centerIn(active.current), [params.id, q]);
  const k = q.trim().toLowerCase();
  const groups = useMemo(() => {
    const ok = (p: Pack) => (!k || p.name.toLowerCase().includes(k))
      && (!opt.progress || p.levels.some((l) => done?.has(String(l.id))))
      && opt.include.every((id) => p.levels.some((l) => String(l.id) === id)) && !opt.exclude.some((id) => p.levels.some((l) => String(l.id) === id));
    const sort = (a: Pack, b: Pack) => (opt.sort === "points" ? b.points - a.points : a.name.localeCompare(b.name)) * (opt.desc ? -1 : 1);
    return TIERS.map((t) => ({ t, packs: packs.filter((p) => !!p.platformer === (mode === "platformer") && (p.tier || "iron") === t.key && ok(p)).sort(sort) })).filter((g) => g.packs.length);
  }, [packs, mode, k, opt, done],
  );
  return (
    <div>
      <div className="flex overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none h-[calc(100vh-120px)]">
        <main className="bg-background-dark rounded-xl flex-col flex shrink-0 w-screen snap-start overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden">
          <div className="px-4 lg:px-12 pt-4">
            <div className="flex flex-col lg:flex-row items-center lg:gap-8 pb-2">
              <h1 className="text-secondary-foreground text-[3rem] font-semibold">Packs</h1>
              <div className="my-2">
                <Tabs size="md" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={(m) => nav({ to: "/packs", search: (old: Record<string, unknown>) => ({ ...old, list: m === "platformer" ? m : undefined, filters: undefined }), replace: true } as never)} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center w-full relative">
                <SearchBar value={q} onChange={setQ} />
                <button type="button" className="contents" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)}>
                  <Funnel size={32} className="mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer" />
                </button>
                {filter && <PackSettings packs={packs.filter((p) => !!p.platformer === (mode === "platformer"))} value={opt} onClose={() => setFilter(false)} onApply={(o) => { setOpt(o, { search: undefined }); setFilter(false); }} />}
              </div>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-col overflow-hidden lg:h-[calc(100vh-260px)] m-2 pt-4">
            <ScrollView className="min-h-0 flex-1 px-3 w-full">
              {!groups.length && <div className="px-4 lg:px-8 py-8"><NotFoundInline text="No packs found." /></div>}
              <div className="flex flex-col md:grid md:grid-cols-2 gap-3 px-4 lg:px-8">
                {groups.map(({ t, packs: ps }) => (
                  <div key={t.key} className="gap-3 bg-background-dark rounded-xl">
                    <div className="flex justify-between w-full p-2 rounded-t-xl" style={{ background: t.bg }}>
                      <h2 className="text-shadow-3">{t.label}</h2>
                    </div>
                    <div className="relative flex min-h-0 flex-col overflow-hidden my-2 pr-1 h-[60vh] lg:h-[40vh]">
                      <ScrollView className="min-h-0 flex-1 px-3 w-full">
                        <div className="flex flex-col gap-2">
                          {ps.map((p) => {
                            const on = params.id === packSlug(p.name) || (params.id && decodeURIComponent(params.id) === p.name);
                            return (
                              <Tooltip.Root key={p.name}>
                              <Tooltip.Trigger asChild>
                              <Link
                                ref={on ? active : undefined}
                                onClick={slideToInfo}
                                to="/packs/$id"
                                params={{ id: p.name }}
                                search={((old: unknown) => old) as never}
                                className={on ? "transition-all p-2 cursor-pointer rounded-lg text-left bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground" : "transition-all bg-background-dark hover:bg-background-light p-2 cursor-pointer rounded-lg text-left"}
                                style={p.color && !on ? { boxShadow: "inset 4px 0 0 " + p.color } : undefined}
                              >
                                <div className="flex justify-between">
                                  <p className="text-xl font-semibold">{p.name}</p>
                                  {/* AREDL: how many of the pack's levels you've beaten */}
                                  <p>{p.levels.filter((l) => done?.has(String(l.id))).length}/{p.levels.length}</p>
                                </div>
                                <div className="h-2 w-full"><Progress pct={p.levels.length ? (p.levels.filter((l) => done?.has(String(l.id))).length * 100) / p.levels.length : 0} height={5} on={!!on} /></div>
                              </Link>
                              </Tooltip.Trigger>
                              {/* AREDL: hovering a pack shows its levels to the right */}
                              <Tooltip.Portal>
                                <Tooltip.Content side="right" sideOffset={4} className={PACK_TIP}>
                                  <h3 className="text-xl font-semibold my-2">{p.name}</h3>
                                  <ul className="flex flex-col gap-1">
                                    {p.levels.map((l) => (
                                      <li key={l.id} className={clsx("group transition-all p-2 rounded-lg pointer-cursor", done?.has(String(l.id)) ? "bg-confirm/30 hover:bg-confirm/80" : "bg-background-dark hover:bg-primary hover:text-primary-foreground")}>
                                        <Link className="flex gap-2 items-center justify-center " to="/list/$id" params={{ id: String(l.id) }}>
                                          <span className={clsx(done?.has(String(l.id)) ? "text-secondary-foreground" : "text-secondary-light", "group-hover:text-secondary-foreground transition-colors")}>{l.position ? "#" + l.position : "-"}</span>
                                          <p className="grow">{l.name}</p>
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                </Tooltip.Content>
                              </Tooltip.Portal>
                              </Tooltip.Root>
                            );
                          })}
                        </div>
                      </ScrollView>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollView>
          </div>
        </main>
        <aside className="h-full w-screen snap-start bg-background-dark rounded-xl p-4 pt-8 flex shrink-0 lg:w-max lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-1"><Outlet /></aside>
      </div>
    </div>
  );
}
