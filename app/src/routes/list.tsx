import { TagsSelector } from "../components/TagsSelector";
import { tagsFor } from "../lib/tags";
import { NumberInput } from "../components/ui/form";
import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, stripSearchParams, useNavigate, useParams } from "@tanstack/react-router";
import { z } from "zod";
import { ClockFading, Funnel, Star } from "lucide-react";
import { cn } from "../lib/cn";
import { get, type Change, type Level } from "../lib/api";
import { SearchBar, ListTabs } from "../components/aredl";
import { useList } from "../lib/url";
import { centerIn, slideToInfo } from "../lib/ui";
import { useAuth } from "../lib/auth";
import { Box, BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, CloseButton, Dialog, Radios, SortArrow, SwitchRow } from "../components/SettingsDialog";
import { NLW_BORDER, NLW_ESTIMATES, NLW_HOVER, NLW_TEXT, NLW_TIERS } from "../lib/nlw";
import { useIdl } from "../lib/idl";
import { PLATFORMER_SINCE, earliest, listAt } from "../lib/timeMachine";

// AREDL's search, sort and filters, kept in the address with AREDL's own names; whatever is at its default is left out
const RANGES = ["position", "records", "edel_enjoyment", "gddl_tier"] as const;
const rangeSchema = z.object({ min: z.number().optional(), max: z.number().optional() });
const rangesSchema = z.record(z.enum(RANGES), rangeSchema);
const NO_RANGES = rangesSchema.parse({ position: {}, records: {}, edel_enjoyment: {}, gddl_tier: {} });
const filtersSchema = z.object({
  ranges: rangesSchema.default(NO_RANGES).catch(NO_RANGES),
  tags: z.record(z.string(), z.boolean()).default({}).catch({}),
  tiers: z.array(z.enum(NLW_TIERS)).default([]).catch([]),
  completion_status: z.enum(["all", "user_completed", "user_uncompleted", "clan_completed", "clan_uncompleted"]).default("all").catch("all"),
  favorited_by_user: z.boolean().default(false).catch(false),
});
const NO_FILTERS = filtersSchema.parse({});
const searchSchema = z.object({
  search: z.string().max(100).default("").catch(""),
  sort: z.enum(["rank", "enjoyment", "records", "creation_date"]).default("rank").catch("rank"),
  reverse: z.boolean().default(false).catch(false),
  filters: filtersSchema.default(NO_FILTERS).catch(NO_FILTERS),
  time_machine: z.string().optional(),
});
type Search = z.infer<typeof searchSchema>;
const DEFAULTS = searchSchema.parse({});
// the dot on the filter button: every setting counts but "Only show favorite levels"
const hasSettings = ({ sort, reverse, filters: f }: Search) => sort !== "rank" || reverse || Object.keys(f.tags).length > 0 || f.tiers.length > 0 || RANGES.some((k) => f.ranges[k].min !== undefined || f.ranges[k].max !== undefined) || f.completion_status !== "all";

// The three display switches are saved in this browser, like AREDL's own settings
type View = { nlw_view_enabled: boolean; always_show_nlw_color_enabled: boolean; show_clan_completions: boolean };
const VIEW_KEY = "tml-list-view";
const readView = (): View => { try { return { nlw_view_enabled: false, always_show_nlw_color_enabled: false, show_clan_completions: false, ...JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") }; } catch { return { nlw_view_enabled: false, always_show_nlw_color_enabled: false, show_clan_completions: false }; } };
// Favourite levels are kept in this browser, logged in or not. Older versions kept one list per account: those are put together once.
const FAV_KEY = "tml-favs";
function readFavs(): string[] {
  try {
    const own = JSON.parse(localStorage.getItem(FAV_KEY) || "null"); if (Array.isArray(own)) return own.map(String);
    const all = new Set<string>();
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ""; if (k.startsWith(FAV_KEY + ":")) { const a = JSON.parse(localStorage.getItem(k) || "[]"); if (Array.isArray(a)) a.forEach((x) => all.add(String(x))); } }
    return [...all];
  } catch { return []; }
}

// AREDL's sort orders (util/levels.ts). Rank: the main list, then legacy (by its place on the Insane Demon List when it has one),
// then pending levels by their tier or estimated placement and name.
type Ranked = Level & { idl: number };
const tierOrder = (l: Level) => { const i = NLW_ESTIMATES.indexOf(l.nlw_tier ?? l.nlw_tier_estimate ?? ""); return i < 0 ? NLW_ESTIMATES.length : i; };
function byRank(a: Ranked, b: Ranked) {
  const pa = !!a.position || !!a.legacy, pb = !!b.position || !!b.legacy;
  if (pa !== pb) return pa ? -1 : 1;
  if (!pa) return tierOrder(a) - tierOrder(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  if (a.legacy && b.legacy) return a.idl !== -1 && b.idl !== -1 ? a.idl - b.idl : a.idl !== -1 ? -1 : b.idl !== -1 ? 1 : 0;
  return (a.position ?? 1e9) - (b.position ?? 1e9);
}
function byEnjoyment(a: Level, b: Level) { const x = a.edel_enjoyment, y = b.edel_enjoyment; return !!x !== !!y ? (x ? -1 : 1) : x && y ? y - x : 0; }
const ORDER = { rank: byRank, enjoyment: byEnjoyment, records: (a: Level, b: Level) => (b.records_count ?? 0) - (a.records_count ?? 0), creation_date: (a: Level, b: Level) => (b.level_id ?? 0) - (a.level_id ?? 0) };

const RANGE_INPUT = "rounded-none hover:bg-transparent clamp-[text-sm-lg-clamp] w-18 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
const RANGE_LABEL: Record<string, string> = { edel_enjoyment: "EDEL Enjoyment", gddl_tier: "GDDL Tier" };
// AREDL's "List Search Settings" window
function ListSettings({ value, view, platformer, onApply, onReset, onClose }: { value: Search; view: View; platformer: boolean; onApply: (o: Search, v: View) => void; onReset: () => void; onClose: () => void }) {
  const [o, setO] = useState<Search>(value);
  const [v, setV] = useState<View>(view);
  const f = o.filters, set = (p: Partial<Search["filters"]>) => setO({ ...o, filters: { ...f, ...p } });
  const put = (k: (typeof RANGES)[number], side: "min" | "max", n: number | null) => set({ ranges: { ...f.ranges, [k]: { ...f.ranges[k], [side]: n ?? undefined } } });
  const H = "clamp-[text-lg-xl-clamp] font-semibold mb-2";
  return (
    <Dialog title="List Search Settings" sub="Sort, filter, and display options for levels shown on the list." onClose={onClose} footerClass="mb-1"
      footer={<>
        <CloseButton className={BTN_PRIMARY} onClick={() => onApply(o, v)}>Apply</CloseButton>
        <CloseButton className={BTN_SECONDARY}>Cancel</CloseButton>
        <CloseButton className={BTN_DESTRUCTIVE} onClick={onReset}>Reset all</CloseButton>
      </>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 id="sort-label" className={H}>Sort Type <SortArrow desc={o.reverse} onClick={() => setO({ ...o, reverse: !o.reverse })} /></h3>
          <div className="mb-4 bg-background-dark p-4 rounded-xl">
            <Radios className="flex flex-col gap-2" value={o.sort} onChange={(sort) => setO({ ...o, sort })} options={[["rank", "Timmylist Rank"], ["enjoyment", "EDEL Enjoyment"], ["records", "Records count"], ["creation_date", "Creation Date"]] as const} />
          </div>
          <h3 className={H}>Settings</h3>
          <div className="flex flex-col gap-3 bg-background-dark p-4 rounded-xl">
            <SwitchRow id="nlw_view_enabled" checked={v.nlw_view_enabled} onChange={(x) => setV({ ...v, nlw_view_enabled: x })} label="NLW View" help="Groups levels in separate sections by their NLW tier (choosen sort type is then applied inside each tier section)" />
            <SwitchRow id="always_show_nlw_color_enabled" checked={v.always_show_nlw_color_enabled} onChange={(x) => setV({ ...v, always_show_nlw_color_enabled: x })} label="Always show NLW border" help="Shows the NLW tier color on level borders even when the NLW View is off." />
            <SwitchRow id="show_clan_completions" checked={v.show_clan_completions} onChange={(x) => setV({ ...v, show_clan_completions: x })} label="Show clan completions" help="Adds a green outline to levels that you have not completed but that someone else in your clan did." />
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H + " "}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[40vh]">
            <ScrollArea className="h-full">
              <div className="mb-4 p-2">
                <h3 className="clamp-[text-sm-lg-clamp] font-semibold">Completion status:</h3>
                <Radios className="flex flex-col gap-2 mb-2" value={f.completion_status} onChange={(k) => set({ completion_status: k })} options={[["all", "All Levels"], ["user_completed", "Completed by User"], ["user_uncompleted", "Not completed by User"], ["clan_completed", "Completed by Clan"], ["clan_uncompleted", "Not completed by Clan"]] as const} />
                <Box id="favorited_by_user" on={f.favorited_by_user} onClick={() => set({ favorited_by_user: !f.favorited_by_user })} className="my-4" />
                <label htmlFor="favorited_by_user" className="ml-2 clamp-[text-sm-lg-clamp]">Only show favorite levels</label>
                <h3 className="clamp-[text-sm-lg-clamp] font-semibold mb-2">NLW Tiers:</h3>
                <div className="flex flex-wrap gap-2">
                  {NLW_TIERS.map((t) => (
                    <div key={t} className="flex items-center space-x-2">
                      <Box id={t} on={f.tiers.includes(t)} onClick={() => set({ tiers: f.tiers.includes(t) ? f.tiers.filter((x) => x !== t) : [...f.tiers, t] })} />
                      <label htmlFor={t} className="clamp-[text-sm-lg-clamp]">{t}</label>
                    </div>
                  ))}
                </div>
              </div>
              {RANGES.map((k) => (
                <div key={k} className="clamp-[mb-1-4-clamp] p-2 rounded-xl">
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold capitalize">{RANGE_LABEL[k] || k}:</h3>
                  <div className="flex items-center space-x-2">
                    <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">From</span>
                    <NumberInput decimalPlaces={2} aria-label={k + " from"} className={RANGE_INPUT} value={f.ranges[k].min ?? null} onChange={(n) => put(k, "min", n)} />
                    <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">to</span>
                    <NumberInput decimalPlaces={2} aria-label={k + " to"} className={RANGE_INPUT} value={f.ranges[k].max ?? null} onChange={(n) => put(k, "max", n)} />
                  </div>
                </div>
              ))}
            </ScrollArea>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Tags</h3>
          <TagsSelector tags={tagsFor(platformer)} states={f.tags} onChange={(tags) => set({ tags })} />
        </div>
      </div>
    </Dialog>
  );
}

// AREDL's "Time Machine" window
function TimeMachine({ value, first, platformer, onApply, onClose }: { value?: string; first: Date; platformer: boolean; onApply: (iso?: string) => void; onClose: () => void }) {
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [v, setV] = useState(() => local(value ? new Date(value) : new Date()));
  return (
    <Dialog title="Time Machine" className="w-xl" onClose={onClose} footerClass="mb-1"
      sub={"Enter the date you want to see the state of the list at. Note that the earliest available date is " + new Date(first.getTime() + first.getTimezoneOffset() * 60000).toLocaleString() + (platformer ? ", as that is when platformer was added on the website." : ", as that is when the Timmylist was first created.")}
      footer={<>
        <CloseButton className={BTN_PRIMARY} onClick={() => { const d = new Date(v); onApply(Number.isNaN(d.getTime()) ? undefined : d.toISOString()); }}>Apply</CloseButton>
        <CloseButton className={BTN_SECONDARY}>Cancel</CloseButton>
        <CloseButton className={BTN_DESTRUCTIVE} onClick={() => onApply(undefined)}>Reset</CloseButton>
      </>}>
      <div className="flex flex-col">
        <input id="time_machine" type="datetime-local" value={v} max={local(new Date())} onChange={(e) => setV(e.target.value)}
          className="rounded-md bg-background-light p-4 text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 w-fit field-sizing-content max-w-lg cursor-text hover:bg-background-dark mx-auto lg:ml-0" />
      </div>
    </Dialog>
  );
}

// AREDL's list page: the level list on the left, the level and its records on the right.
export const Route = createFileRoute("/list")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(DEFAULTS)] },
  loader: () => Promise.all([get<Level[]>("/levels"), get<Change[]>("/changelog").catch(() => [] as Change[])]),
  component: ListLayout,
});

function Sidebar({ levels, changes }: { levels: Level[]; changes: Change[] }) {
  const sp = Route.useSearch();
  const nav = useNavigate();
  const setSearch = (p: Partial<Search>) => nav({ to: ".", search: (old: Search) => ({ ...old, ...p }), replace: true } as never);
  const [mode] = useList();
  const [open, setOpen] = useState<"" | "filters" | "time">("");
  const [view, setView] = useState<View>(readView);
  const A = useAuth();
  const me = A.profile?.username || "";
  const [done, setDone] = useState<Set<string> | null>(null);
  const [clanDone, setClanDone] = useState<Set<string> | null>(null);
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => { setFavs(readFavs()); }, []);
  useEffect(() => {
    if (!me) { setDone(null); setClanDone(null); return; } // logged out: nothing is known to be completed, or not completed
    get<{ records: { level: { id: number | string } | null }[]; clan: { tag: string | null } | null }>("/users/" + encodeURIComponent(me) + "?list=all").then((u) => {
      setDone(new Set(u.records.map((r) => String(r.level?.id))));
      if (u.clan?.tag) get<{ completed: { level: { id: number | string } }[] }>("/clans/" + encodeURIComponent(u.clan.tag) + "?list=all").then((c) => setClanDone(new Set(c.completed.map((x) => String(x.level.id)))), () => setClanDone(null));
      else setClanDone(new Set());
    }, () => setDone(null));
  }, [me]);
  const toggleFav = (id: string) => { const n = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]; setFavs(n); try { localStorage.setItem(FAV_KEY, JSON.stringify(n)); } catch { /* not saved */ } };
  const params = useParams({ strict: false }) as { id?: string };
  const active = useRef<HTMLAnchorElement>(null);
  const tm = sp.time_machine ? new Date(sp.time_machine) : null;
  // AREDL: a legacy level shows its place on the Insane Demon List after its name
  const idlList = useIdl(mode === "classic" && levels.some((l) => l.legacy)), idl = useMemo(() => new Map(idlList.map((l) => [l.name, l.position])), [idlList]);
  const base = useMemo(() => (tm ? listAt(levels, changes, tm) : levels), [levels, changes, sp.time_machine]);
  const shown = useMemo(() => {
    const { search, sort, reverse, filters: f } = sp, n = search === "" ? NaN : Number(search);
    const inRange = (x: number | null | undefined, { min, max }: { min?: number; max?: number }) => (min === undefined && max === undefined) || (x != null && (min === undefined || x >= min) && (max === undefined || x <= max));
    const beaten = (l: Level) => done?.has(String(l.id)), byClan = (l: Level) => clanDone?.has(String(l.id));
    const out: Ranked[] = base.filter((l) => !!l.platformer === (mode === "platformer")).map((l) => ({ ...l, idl: l.legacy ? idl.get(l.name) ?? -1 : -1 })).filter((l) =>
      ((!Number.isNaN(n) && (l.level_id === n || l.position === n || l.song?.newgrounds_id === n)) || l.name.toLowerCase().includes(search.toLowerCase()))
      && Object.keys(f.tags).every((t) => l.tags.includes(t) === f.tags[t])
      && inRange(l.position, f.ranges.position) && inRange(l.records_count ?? 0, f.ranges.records) && inRange(l.edel_enjoyment, f.ranges.edel_enjoyment) && inRange(l.gddl_tier, f.ranges.gddl_tier)
      && (!f.tiers.length || f.tiers.some((t) => t === l.nlw_tier))
      && (f.completion_status === "all" || (f.completion_status === "user_completed" ? beaten(l) === true : f.completion_status === "user_uncompleted" ? beaten(l) === false : f.completion_status === "clan_completed" ? byClan(l) === true : byClan(l) === false))
      && (!f.favorited_by_user || favs.includes(String(l.id))));
    return out.sort((a, b) => (reverse ? -ORDER[sort](a, b) : ORDER[sort](a, b)));
  }, [base, mode, sp.search, sp.sort, sp.reverse, sp.filters, done, clanDone, favs, idl]); // eslint-disable-line react-hooks/exhaustive-deps
  // NLW View: one section per tier, hardest first (pending levels under their estimate); levels with no tier are left out, like AREDL
  const sections = useMemo(() => (view.nlw_view_enabled ? NLW_TIERS.map((t) => ({ tier: t as string, label: "", rows: shown.filter((l) => (l.nlw_tier ?? l.nlw_tier_estimate) === t) })).filter((s) => s.rows.length) : sp.sort !== "rank" ? [{ tier: "", label: "", rows: shown }] : [{ tier: "", label: "", rows: shown.filter((l) => l.position) }, { tier: "", label: "Legacy", rows: shown.filter((l) => !l.position && l.legacy) }, { tier: "", label: "Pending", rows: shown.filter((l) => !l.position && !l.legacy) }].filter((s) => s.rows.length)), [shown, view.nlw_view_enabled, sp.sort]);
  // bring the open level into view inside the list only (scrollIntoView would also nudge the phone layout sideways)
  useEffect(() => centerIn(active.current), [params.id, sp.search]);
  const row = (l: Ranked) => {
    const on = String(l.id) === params.id, showTier = view.nlw_view_enabled || view.always_show_nlw_color_enabled, tier = showTier ? NLW_BORDER[l.nlw_tier ?? l.nlw_tier_estimate ?? ""] : undefined;
    const fav = favs.includes(String(l.id)), beaten = !!done?.has(String(l.id)), clan = view.show_clan_completions && clanDone?.has(String(l.id)) && !done?.has(String(l.id));
    return (
      <Link
        key={l.id}
        ref={on ? active : undefined}
        to="/list/$id"
        params={{ id: String(l.id) }}
        search={((old: Record<string, unknown>) => ({ ...old, records: undefined })) as never}
        activeProps={{}}
        onClick={slideToInfo}
        className={cn("p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none", tier ? ["border-l-8", tier] : "pl-3.5") + " " +
          (on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground transition-none"
            : cn("bg-background-lighttransparent hover:bg-secondary-light", clan && "inset-ring-3 inset-ring-confirm/30 hover:inset-ring-0", showTier && l.nlw_tier && NLW_HOVER[l.nlw_tier], beaten && "bg-confirm/60 hover:bg-confirm/90"))}
      >
        <p className="w-20 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{l.position ? "#" + l.position : "-"}</p>
        <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate ">{l.name}{" "}{l.idl !== -1 && <span className="text-secondary-light">(IDL #{l.idl})</span>}</p>
        <Star fill={fav ? "currentColor" : "none"} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(String(l.id)); }}
          className={cn("size-6.5 ml-auto cursor-pointer transition-opacity", fav ? "opacity-80 group-hover:opacity-100" : "opacity-0 group-hover:opacity-80 hover:opacity-100")} />
      </Link>
    );
  };
  return (
    <section className="flex shrink-0 w-screen snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/4 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden bg-background-dark rounded-2xl">
      <div className="flex flex-col items-center gap-4 w-full">
        {/* AREDL: the other list opens clean, without the search, filters or time machine date */}
        <ListTabs className="pt-4 pb-2 w-5/6" size="md" value={mode} onChange={(m) => {
          const first = levels.filter((l) => !!l.platformer === (m === "platformer")).sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9))[0], search = m === "platformer" ? { list: m } : {};
          nav((first ? { to: "/list/$id", params: { id: String(first.id) }, search } : { to: "/list", search }) as never);
        }} />
        <div className="flex justify-between items-center mb-2 w-11/12">
          <SearchBar value={sp.search} onChange={(search) => setSearch({ search })} />
          <button type="button" aria-label="Open list filters" onClick={() => setOpen("filters")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <Funnel size={32} />
            {hasSettings(sp) && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          <button type="button" aria-label="Open time machine" onClick={() => setOpen("time")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <ClockFading size={32} />
            {sp.time_machine && <span className="absolute -right-1 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          {open === "filters" && <ListSettings value={sp} view={view} platformer={mode === "platformer"} onClose={() => setOpen("")} onReset={() => setSearch({ ...DEFAULTS, time_machine: undefined })}
            onApply={(o, v) => { setView(v); try { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch { /* not saved */ } setSearch(o); }} />}
          {open === "time" && <TimeMachine value={sp.time_machine} platformer={mode === "platformer"} first={mode === "platformer" ? PLATFORMER_SINCE : earliest(changes) ?? new Date()} onClose={() => setOpen("")} onApply={(iso) => setSearch({ time_machine: iso })} />}
        </div>
        <ScrollArea className="h-[calc(100vh-305px)] w-full">
            {sections.map((s) => (
              <div key={s.tier || s.label || "all"}>
                {/* AREDL: under the main list come the LEGACY and PENDING lists, each with a grey divider */}
                {s.label && (
                  <div className="py-2">
                    <div className="flex items-center gap-3 text-gray-400">
                      <div data-orientation="horizontal" role="none" className="w-full flex-1 bg-current h-1" />
                      <span className="font-semibold uppercase text-center text-inherit">{s.label}</span>
                      <div data-orientation="horizontal" role="none" className="w-full flex-1 bg-current h-1" />
                    </div>
                  </div>
                )}
                {s.tier && (
                  <div className="py-2">
                    <div className={cn("flex items-center gap-3", NLW_TEXT[s.tier])}>
                      <div role="none" data-orientation="horizontal" className="w-full flex-1 bg-current h-1" />
                      <span className="font-semibold uppercase text-center text-inherit">{s.tier}</span>
                      <div role="none" data-orientation="horizontal" className="w-full flex-1 bg-current h-1" />
                    </div>
                  </div>
                )}
                {s.rows.map(row)}
              </div>
            ))}
            {/* AREDL: a little surprise for anyone who travels back to 1987 */}
            {tm?.getFullYear() === 1987 && <img className="object-contain drop-shadow-2xl" src="https://aredl.net/assets/1987.webp" alt="1987 easter egg" />}
          </ScrollArea>
      </div>
    </section>
  );
}

function ListLayout() {
  const [levels, changes] = Route.useLoaderData();
  return (
    <div className="flex h-[calc(100vh-120px)] overflow-y-hidden overflow-x-scroll snap-x snap-mandatory gap-x-2 lg:flex-1 lg:overflow-x-hidden lg:snap-none">
      <Sidebar levels={levels} changes={changes} />
      <section className="flex shrink-0 lg:snap-none h-full lg:shrink lg:basis-3/4 lg:min-w-0 lg:flex-3 gap-x-2"><Outlet /></section>
    </div>
  );
}
