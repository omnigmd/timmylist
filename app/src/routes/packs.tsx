import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, stripSearchParams, useNavigate, useParams } from "@tanstack/react-router";
import { cn } from "../lib/cn";
import { z } from "zod";
import { Tooltip } from "radix-ui";

const PACK_TIP = "z-50 overflow-hidden rounded-md border py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 px-3 bg-background-light border-none";
import { useAuth } from "../lib/auth";
import { CheckBox, CloseButton, Dialog, H3, Radios, SortArrow } from "../components/SettingsDialog";
import { Funnel, SquarePlus, X } from "lucide-react";
import { get, levelPrefix, type Level, type Pack } from "../lib/api";
import { SearchBar, ListTabs } from "../components/aredl";
import { ProgressBar } from "../components/ui/progress";
import { useList } from "../lib/url";
import { slideToInfo, useCentered } from "../lib/ui";
import { NotFoundInline } from "../components/NotFound";
import { Picker } from "../components/Picker";
import { byTier, packSlug, type Tier } from "../lib/packs";
import { usePageScope } from "../lib/staffMode";
import { NewTierTool, TierTool } from "../lib/onPage";
import { meta } from "../lib/meta";

export type PackFull = Pack & { color?: string | null; description?: string | null; victors: { name: string; country: string; finished_at: string | null }[] };

// AREDL's search, sort and filters, kept in the address with AREDL's own names; whatever is at its default is left out
const filtersSchema = z.object({
  progress_only: z.boolean().default(false).catch(false),
  /** true = the pack must have the level, false = it must not */
  levels: z.record(z.string(), z.boolean()).default({}).catch({}),
});
const NO_FILTERS = filtersSchema.parse({});
const searchSchema = z.object({
  search: z.string().max(100).default("").catch(""),
  sort: z.enum(["name", "points"]).default("name").catch("name"),
  reverse: z.boolean().default(false).catch(false),
  filters: filtersSchema.default(NO_FILTERS).catch(NO_FILTERS),
});
type Search = z.infer<typeof searchSchema>;
const DEFAULTS = searchSchema.parse({});

export const Route = createFileRoute("/packs")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(DEFAULTS)] },
  loader: () => get<PackFull[]>("/packs"),
  head: () => ({ meta: meta({ title: "Packs" }) }),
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

// AREDL's "Packs Search Settings" window: sort, a progress filter, and levels a pack must (or must not) have
function PackSettings({ platformer, value, onApply, onClose }: { platformer: boolean; value: Search; onApply: (o: Search) => void; onClose: () => void }) {
  const [o, setO] = useState(value);
  const [adding, setAdding] = useState(false);
  // AREDL lets you pick from the whole list here (legacy levels left out)
  const [levels, setLevels] = useState<Level[]>([]);
  useEffect(() => { get<Level[]>("/levels").then((l) => setLevels(l.filter((x) => !x.legacy && !!x.platformer === platformer)), () => {}); }, [platformer]);
  // AREDL's PackLevelsSelector: green = the pack must have it, red = must not; a click switches, the X removes it
  const states = o.filters.levels, setStates = (l: Record<string, boolean>) => setO({ ...o, filters: { ...o.filters, levels: l } });
  const put = (id: string, v?: boolean) => { const n = { ...states }; if (v === undefined) delete n[id]; else n[id] = v; setStates(n); };
  return (
    <Dialog title="Packs Search Settings" sub="Sort and filter options for packs." onClose={onClose}
      footer={<><CloseButton onClick={() => onApply(o)}>Apply</CloseButton><CloseButton variant="secondary">Cancel</CloseButton></>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 id="sort-label" className={H3}>Sort Type{" "}<SortArrow desc={o.reverse} onClick={() => setO({ ...o, reverse: !o.reverse })} /></h3>
          <Radios className="flex flex-col gap-2 bg-background-dark lg:h-[30vh] p-4 rounded-xl" value={o.sort} onChange={(sort) => setO({ ...o, sort })} options={[["name", "Pack Name"], ["points", "Points awarded"]] as const} />
        </div>
        <div className="md:col-span-2">
          <h3 className={H3 + " "}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[30vh]">
            <ScrollArea className="h-full">
              <CheckBox id="progress" checked={o.filters.progress_only} onChange={(progress_only) => setO({ ...o, filters: { ...o.filters, progress_only } })} label="Only show packs on which you have progress" />
            </ScrollArea>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H3}>Include/Exclude Levels</h3>
          <div className="bg-background-dark  h-[30vh] rounded-lg p-4 w-full">
            <ScrollArea className="h-full">
              <div className="flex items-center flex-wrap gap-2">
                {Object.keys(states).map((id) => (
                  <button key={id} type="button" onClick={() => put(id, !states[id])} className={"flex gap-2 items-center px-2 py-1 text-sm font-medium rounded cursor-pointer transition-colors " + (states[id] ? "bg-confirm text-secondary-foreground hover:bg-confirm-transparent" : "bg-destructive text-secondary-foreground hover:bg-destructive-transparent")}>
                    {levels.find((l) => String(l.id) === id)?.name}
                    <X aria-label="Remove" className={"h-4 w-4 rounded-full p-px hover:bg-secondary-foreground transition-colors cursor-pointer " + (states[id] ? "hover:text-confirm" : "hover:text-destructive")} onClick={(e) => { e.stopPropagation(); put(id); }} />
                  </button>
                ))}
                <SquarePlus size={24} role="button" aria-label="Add levels" className="transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer" onClick={() => setAdding(true)} />
                {adding && <Picker kind="level" multi value="" items={levels.filter((l) => !l.legacy).map((l) => ({ key: String(l.id), label: l.name, prefix: levelPrefix(l) }))} onClose={() => setAdding(false)} onSave={(v) => setStates({ ...states, ...Object.fromEntries(v.split(",").filter(Boolean).map((id) => [id, true])) })} />}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

const isOpen = (p: { name: string }, id?: string) => id === p.name || id === packSlug(p.name);
/** one tier with its packs, in its own scroll area */
function TierBox({ tier: t, packs: ps, list, done, open, search, tools }: { tier: Tier; packs: PackFull[]; list: "classic" | "platformer"; done: Set<string> | null; open?: string; search: string; tools: boolean }) {
  const scroller = useRef<HTMLDivElement>(null), active = useRef<HTMLAnchorElement>(null), on = ps.some((p) => isOpen(p, open));
  useCentered(scroller, () => active.current, on, open + "|" + search);
  return (
                <div data-open-tier={on || undefined} className="gap-3 bg-background-dark rounded-xl ">
                  <div className="flex justify-between w-full p-2 rounded-t-xl" style={{ background: t.color }}>
                    <h2 className="text-shadow-3">{t.name}</h2>
                    {tools && <TierTool tier={t} list={list} />}
                  </div>
                  <ScrollArea viewportRef={scroller} className="my-2 pr-1 h-[60vh] lg:h-[40vh]">
                      <div className="flex flex-col gap-2">
                        {ps.map((p) => {
                          const on = isOpen(p, open);
                          const beat = (l: { id: string | number }) => !!done?.has(String(l.id)), have = p.levels.filter(beat).length;
                          return (
                            <Tooltip.Root key={p.name}>
                            <Tooltip.Trigger asChild>
                            <Link
                              ref={on ? active : undefined}
                              onClick={slideToInfo}
                              to="/packs/$id"
                              params={{ id: p.name }}
                              search={((old: unknown) => old) as never}
                              className={cn("transition-all bg-background-dark hover:bg-background-light p-2 cursor-pointer rounded-lg text-left", on && "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground")}
                              style={p.color && !on ? { boxShadow: "inset 4px 0 0 " + p.color } : undefined}
                            >
                              <div className="flex justify-between">
                                <p className="text-xl font-semibold">{p.name}</p>
                                {/* AREDL: how many of the pack's levels you've beaten */}
                                <p>{have}/{p.levels.length}</p>
                              </div>
                              <div className="h-2 w-full"><ProgressBar value={have} max={p.levels.length} height={5} barClass={on ? "bg-primary-foreground" : undefined} animate /></div>
                            </Link>
                            </Tooltip.Trigger>
                            {/* AREDL: hovering a pack shows its levels to the right */}
                            <Tooltip.Portal>
                              <Tooltip.Content side="right" sideOffset={4} className={PACK_TIP}>
                                <h3 className="text-xl font-semibold my-2">{p.name}</h3>
                                <ul className="flex flex-col gap-1">
                                  {[...p.levels].sort((a, b) => (a.position || 1e9) - (b.position || 1e9)).map((l) => (
                                    <li key={l.id} className={cn("group bg-background-dark hover:bg-primary hover:text-primary-foreground transition-all p-2 rounded-lg pointer-cursor", beat(l) && "bg-confirm/30 hover:bg-confirm/80")}>
                                      <Link className="flex gap-2 items-center justify-center " to="/list/$id" params={{ id: String(l.id) }}>
                                        <span className={cn(beat(l) ? "text-secondary-foreground" : "text-secondary-light", "group-hover:text-secondary-foreground transition-colors")}>{l.position ? <>#{l.position}</> : "-"}</span>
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
                    </ScrollArea>
                </div>
  );
}

function Packs() {
  const packs = Route.useLoaderData();
  const params = useParams({ strict: false }) as { id?: string };
  const [mode] = useList(), nav = useNavigate();
  const sp = Route.useSearch(), { search: q, sort, reverse, filters } = sp;
  const setSearch = (p: Partial<Search>) => nav({ to: ".", search: (old: Search) => ({ ...old, ...p }), replace: true } as never);
  const [filter, setFilter] = useState(false);
  const done = useDone();
  const groups = useMemo(() => {
    const beat = (l: { id: string | number }) => !!done?.has(String(l.id));
    const ok = (p: Pack) => p.name.toLowerCase().includes(q.toLowerCase()) && (!filters.progress_only || p.levels.some(beat))
      && Object.keys(filters.levels).every((id) => p.levels.some((l) => String(l.id) === id) === filters.levels[id]);
    const order = (a: Pack, b: Pack) => (sort === "name" ? a.name.localeCompare(b.name) : b.points - a.points) * (reverse ? -1 : 1);
    return byTier(packs.filter((p) => !!p.platformer === (mode === "platformer") && ok(p)).sort(order));
  }, [packs, mode, q, sort, reverse, filters, done]);
  const tiers = usePageScope()("pack_tier_modify"); // may this person change the tiers?
  // the tier of the open pack comes into view, and inside it the pack
  const scroller = useRef<HTMLDivElement>(null), open = params.id ? groups.find((t) => t.packs.some((p) => isOpen(p, params.id)))?.id : undefined;
  useCentered(scroller, () => scroller.current?.querySelector<HTMLElement>("[data-open-tier]"), !!open, open + "|" + q);
  return (
    <div className="flex overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none h-[calc(100vh-120px)]">
      <main className="bg-background-dark rounded-xl flex-col flex shrink-0 w-screen snap-start overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden">
        <div className="px-4 lg:px-12 pt-4">
          <div className="flex flex-col lg:flex-row items-center lg:gap-8 pb-2">
            <h1 className="text-secondary-foreground text-[3rem] font-semibold">Packs</h1>
            <ListTabs className="my-2" size="md" value={mode} onChange={(m) => nav({ to: "/packs", search: (old: Record<string, unknown>) => ({ ...old, list: m === "platformer" ? m : undefined, filters: undefined }), replace: true } as never)} />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center w-full">
              <SearchBar value={q} onChange={(search) => setSearch({ search })} />
              <Funnel size={32} role="button" aria-label="Filters" className="mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer" onClick={() => setFilter(true)} />
              {filter && <PackSettings platformer={mode === "platformer"} value={sp} onClose={() => setFilter(false)} onApply={(o) => setSearch({ ...o, search: "" })} />}
            </div>
            {tiers && <NewTierTool list={mode} />}
          </div>
        </div>
        <ScrollArea viewportRef={scroller} className="lg:h-[calc(100vh-260px)] m-2 pt-4">
            {!groups.length && <div className="px-4 lg:px-8 py-8"><NotFoundInline text="No packs found." /></div>}
            <div className="flex flex-col md:grid md:grid-cols-2 gap-3 px-4 lg:px-8">
              {groups.map(({ packs, ...t }) => <TierBox key={t.id} tier={t} packs={packs} list={mode} done={done} open={params.id} search={q} tools={tiers} />)}
            </div>
          </ScrollArea>
      </main>
      <aside className="h-full w-screen snap-start bg-background-dark rounded-xl p-4 pt-8 flex shrink-0 lg:w-max lg:snap-none lg:shrink lg:basis-1/2 lg:min-w-0 lg:flex-1"><Outlet /></aside>
    </div>
  );
}
