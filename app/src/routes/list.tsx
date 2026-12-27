import { TagsSelector } from "../components/TagsSelector";
import { tagsFor } from "../lib/tags";
import { ScrollView } from "../components/ui/scroll";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { ClockFading, Funnel, Star } from "lucide-react";
import clsx from "clsx";
import { get, type Change, type Level } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";
import { useList } from "../lib/url";
import { centerIn, slideToInfo } from "../lib/ui";
import { useAuth } from "../lib/auth";
import { Box, BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, Dialog, Radios, SortArrow, SwitchRow } from "../components/SettingsDialog";
import { NLW_BORDER, NLW_ESTIMATES, NLW_HOVER, NLW_TEXT, NLW_TIERS } from "../lib/nlw";
import { useIdl } from "../lib/idl";
import { earliest, listAt } from "../lib/timeMachine";

// AREDL's list filters, kept in the address bar like AREDL (?search=, ?filters=, ?time_machine=)
type Range = { from?: number; to?: number };
type Filters = {
  ranges: { position: Range; records: Range; edel_enjoyment: Range; gddl_tier: Range };
  tags: { [tag: string]: boolean }; tiers: string[];
  completion_status: "all" | "user_completed" | "user_uncompleted" | "clan_completed" | "clan_uncompleted";
  favorited_by_user: boolean; sort?: "rank" | "enjoyment" | "records" | "creation_date"; desc?: boolean;
};
const DEFAULT_FILTERS: Filters = { ranges: { position: {}, records: {}, edel_enjoyment: {}, gddl_tier: {} }, tags: {}, tiers: [], completion_status: "all", favorited_by_user: false };
type Search = { search?: string; filters?: Filters; time_machine?: string };
// the dot on the filter button: AREDL shows it for every setting but "Favorited by you"
const hasSettings = (f: Filters) => !isDefault({ ...f, favorited_by_user: false });
const isDefault = (f: Filters) => JSON.stringify({ ...f, sort: f.sort || "rank", desc: !!f.desc }) === JSON.stringify({ ...DEFAULT_FILTERS, sort: "rank", desc: false });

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

const RANGE_INPUT = "p-4 text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 rounded-none hover:bg-transparent clamp-[text-sm-lg-clamp] w-18 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
// AREDL's "List Search Settings" window
function ListSettings({ value, view, platformer, onApply, onClose }: { levels: Level[]; value: Filters; view: View; platformer: boolean; onApply: (f: Filters, v: View) => void; onClose: () => void }) {
  const [f, setF] = useState<Filters>(value);
  const [v, setV] = useState<View>(view);
  const set = (p: Partial<Filters>) => setF({ ...f, ...p });
  const H = "clamp-[text-lg-xl-clamp] font-semibold mb-2";
  const range = (k: keyof Filters["ranges"], label: string) => {
    const r = f.ranges[k], put = (side: "from" | "to", s: string) => { const n = s.trim() === "" ? undefined : Number(s.replace(",", ".")); set({ ranges: { ...f.ranges, [k]: { ...r, [side]: n !== undefined && Number.isFinite(n) ? n : undefined } } }); };
    return (
      <div className="clamp-[mb-1-4-clamp] p-2 rounded-xl">
        <h3 className="clamp-[text-sm-lg-clamp] font-semibold capitalize">{label} :</h3>
        <div className="flex items-center space-x-2">
          <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">From</span>
          <input type="text" className={RANGE_INPUT} value={r.from ?? ""} onChange={(e) => put("from", e.target.value)} />
          <span className="clamp-[text-sm-lg-clamp] text-secondary-foreground">to</span>
          <input type="text" className={RANGE_INPUT} value={r.to ?? ""} onChange={(e) => put("to", e.target.value)} />
        </div>
      </div>
    );
  };
  return (
    <Dialog title="List Search Settings" sub="Sort, filter, and display options for levels shown on the list." onClose={onClose}
      footer={<>
        <button type="button" className={BTN_PRIMARY} onClick={() => onApply(f, v)}>Apply</button>
        <button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button>
        <button type="button" className={BTN_DESTRUCTIVE} onClick={() => onApply(DEFAULT_FILTERS, { nlw_view_enabled: false, always_show_nlw_color_enabled: false, show_clan_completions: false })}>Reset all</button>
      </>}>
      <div className="grid gap-4 md:grid-cols-6">
        <div className="md:col-span-2">
          <h3 id="sort-label" className={H}>Sort Type <SortArrow desc={!!f.desc} onClick={() => set({ desc: !f.desc })} /></h3>
          <div className="mb-4 bg-background-dark p-4 rounded-xl">
            <Radios className="flex flex-col gap-2" value={f.sort || "rank"} onChange={(k) => set({ sort: k })} options={[["rank", "Timmylist Rank"], ["enjoyment", "EDEL Enjoyment"], ["records", "Records count"], ["creation_date", "Creation Date"]] as const} />
          </div>
          <h3 className={H}>Settings</h3>
          <div className="flex flex-col gap-3 bg-background-dark p-4 rounded-xl">
            <SwitchRow id="nlw_view_enabled" checked={v.nlw_view_enabled} onChange={(x) => setV({ ...v, nlw_view_enabled: x })} label="NLW View" help="Groups levels in separate sections by their NLW tier (choosen sort type is then applied inside each tier section)" />
            <SwitchRow id="always_show_nlw_color_enabled" checked={v.always_show_nlw_color_enabled} onChange={(x) => setV({ ...v, always_show_nlw_color_enabled: x })} label="Always show NLW border" help="Shows the NLW tier color on level borders even when the NLW View is off." />
            <SwitchRow id="show_clan_completions" checked={v.show_clan_completions} onChange={(x) => setV({ ...v, show_clan_completions: x })} label="Show clan completions" help="Adds a green outline to levels that you have not completed but that someone else in your clan did." />
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Filters</h3>
          <div className="mb-4 bg-background-dark p-2 rounded-xl lg:h-[40vh]">
            <div className="relative flex min-h-0 flex-col overflow-hidden h-full">
              <ScrollView className="min-h-0 flex-1 px-3 w-full">
                <div className="mb-4 p-2">
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold">Completion status:</h3>
                  <Radios className="flex flex-col gap-2 mb-2" value={f.completion_status} onChange={(k) => set({ completion_status: k })} options={[["all", "All Levels"], ["user_completed", "Completed by User"], ["user_uncompleted", "Not completed by User"], ["clan_completed", "Completed by Clan"], ["clan_uncompleted", "Not completed by Clan"]] as const} />
                  <Box id="favorited_by_user" on={f.favorited_by_user} onClick={() => set({ favorited_by_user: !f.favorited_by_user })} className="my-4" />
                  <label htmlFor="favorited_by_user" className="ml-2 clamp-[text-sm-lg-clamp] cursor-pointer" onClick={() => set({ favorited_by_user: !f.favorited_by_user })}>Only show favorite levels</label>
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold mb-2">NLW Tiers:</h3>
                  <div className="flex flex-wrap gap-2">
                    {NLW_TIERS.map((t) => {
                      const on = f.tiers.includes(t), flip = () => set({ tiers: on ? f.tiers.filter((x) => x !== t) : [...f.tiers, t] });
                      return (
                        <div key={t} className="flex items-center space-x-2">
                          <Box id={t} on={on} onClick={flip} />
                          <label htmlFor={t} className="clamp-[text-sm-lg-clamp] cursor-pointer" onClick={flip}>{t}</label>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {range("position", "position")}
                {range("records", "records")}
                {range("edel_enjoyment", "EDEL Enjoyment")}
                {range("gddl_tier", "GDDL Tier")}
              </ScrollView>
            </div>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Tags</h3>
          <TagsSelector tags={tagsFor(platformer)} states={f.tags} onChange={(t) => set({ tags: t })} />
        </div>
      </div>
    </Dialog>
  );
}

// AREDL's "Time Machine" window
function TimeMachine({ value, first, platformer, onApply, onClose }: { value?: string; first: Date | null; platformer: boolean; onApply: (iso?: string) => void; onClose: () => void }) {
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [v, setV] = useState(() => local(value ? new Date(value) : new Date()));
  const firstText = first ? new Date(first.getTime() + first.getTimezoneOffset() * 60000).toLocaleString() : "the day its first level is placed";
  return (
    <Dialog title="Time Machine" width="w-xl" onClose={onClose}
      sub={"Enter the date you want to see the state of the list at. Note that the earliest available date is " + firstText + (platformer ? ", as that is when platformer was added on the website." : ", as that is when the Timmylist was first created.")}
      footer={<>
        <button type="button" className={BTN_PRIMARY} onClick={() => { const d = new Date(v); onApply(Number.isNaN(d.getTime()) ? undefined : d.toISOString()); }}>Apply</button>
        <button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button>
        <button type="button" className={BTN_DESTRUCTIVE} onClick={() => onApply(undefined)}>Reset</button>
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
  validateSearch: (s: Record<string, unknown>): Search => ({
    search: typeof s.search === "string" && s.search ? s.search : undefined,
    filters: s.filters && typeof s.filters === "object" ? ({ ...DEFAULT_FILTERS, ...(s.filters as Filters), ranges: { ...DEFAULT_FILTERS.ranges, ...((s.filters as Filters).ranges || {}) } }) : undefined,
    time_machine: typeof s.time_machine === "string" && !Number.isNaN(Date.parse(s.time_machine)) ? s.time_machine : undefined,
  }),
  loader: () => Promise.all([get<Level[]>("/levels"), get<Change[]>("/changelog").catch(() => [] as Change[])]),
  component: ListLayout,
});

function Sidebar({ levels, changes }: { levels: Level[]; changes: Change[] }) {
  const sp = Route.useSearch();
  const nav = useNavigate();
  const setSearch = (p: Partial<Search>) => nav({ to: ".", search: (old: Search) => ({ ...old, ...p }), replace: true } as never);
  const filters = sp.filters || DEFAULT_FILTERS;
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
    if (!me) { setDone(null); setClanDone(null); return; }
    get<{ records: { level: { id: number | string } | null }[]; clan: { tag: string | null } | null }>("/users/" + encodeURIComponent(me) + "?list=all").then((u) => {
      setDone(new Set(u.records.map((r) => String(r.level?.id))));
      if (u.clan?.tag) get<{ completed: { level: { id: number | string } }[] }>("/clans/" + encodeURIComponent(u.clan.tag) + "?list=all").then((c) => setClanDone(new Set(c.completed.map((x) => String(x.level.id)))), () => setClanDone(null));
      else setClanDone(null);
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
    const k = (sp.search || "").trim().toLowerCase(), f = filters, R = f.ranges;
    const inR = (x: number | null | undefined, r: Range) => (r.from === undefined || (x != null && x >= r.from)) && (r.to === undefined || (x != null && x <= r.to));
    let out: Ranked[] = base.filter((l) => !!l.platformer === (mode === "platformer")).map((l) => ({ ...l, idl: l.legacy ? idl.get(l.name) ?? -1 : -1 }))
      .filter((l) => !k || l.name.toLowerCase().includes(k) || String(l.position) === k.replace("#", "") || String(l.level_id) === k || String(l.song?.newgrounds_id ?? "") === k)
      .filter((l) => inR(l.position, R.position) && inR(l.records_count ?? 0, R.records) && (R.edel_enjoyment.from === undefined && R.edel_enjoyment.to === undefined || inR(l.edel_enjoyment, R.edel_enjoyment)) && (R.gddl_tier.from === undefined && R.gddl_tier.to === undefined || inR(l.gddl_tier, R.gddl_tier)))
      .filter((l) => Object.entries(f.tags).every(([t, want]) => l.tags.includes(t) === want))
      .filter((l) => !f.tiers.length || (l.nlw_tier && f.tiers.includes(l.nlw_tier)))
      .filter((l) => !f.favorited_by_user || favs.includes(String(l.id)));
    const id = (l: Level) => String(l.id);
    if (done && f.completion_status === "user_completed") out = out.filter((l) => done.has(id(l)));
    if (done && f.completion_status === "user_uncompleted") out = out.filter((l) => !done.has(id(l)));
    if (clanDone && f.completion_status === "clan_completed") out = out.filter((l) => clanDone.has(id(l)));
    if (clanDone && f.completion_status === "clan_uncompleted") out = out.filter((l) => !clanDone.has(id(l)));
    const cmp = ORDER[f.sort || "rank"] ?? byRank;
    return out.slice().sort((a, b) => (f.desc ? -cmp(a, b) : cmp(a, b)));
  }, [base, mode, sp.search, filters, done, clanDone, favs, idl]);
  // NLW View: one section per tier, hardest first (pending levels under their estimate); levels with no tier are left out, like AREDL
  const sections = useMemo(() => (view.nlw_view_enabled ? NLW_TIERS.map((t) => ({ tier: t as string, label: "", rows: shown.filter((l) => (l.nlw_tier ?? l.nlw_tier_estimate) === t) })).filter((s) => s.rows.length) : (filters.sort || "rank") !== "rank" ? [{ tier: "", label: "", rows: shown }] : [{ tier: "", label: "", rows: shown.filter((l) => l.position) }, { tier: "", label: "Legacy", rows: shown.filter((l) => !l.position && l.legacy) }, { tier: "", label: "Pending", rows: shown.filter((l) => !l.position && !l.legacy) }].filter((s) => s.rows.length)), [shown, view.nlw_view_enabled, filters.sort]);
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
        className={clsx(
          "p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none",
          tier ? "border-l-8 " + tier : "pl-3.5",
          !on && showTier && l.nlw_tier && NLW_HOVER[l.nlw_tier],
          on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground transition-none" : beaten ? "bg-confirm/60 hover:bg-confirm/90" : "bg-background-lighttransparent hover:bg-secondary-light",
          !on && clan && "inset-ring-3 inset-ring-confirm/30 hover:inset-ring-0",
        )}
      >
        <p className="w-20 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{l.position ? "#" + l.position : "-"}</p>
        <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate ">{l.name}{" "}{l.idl !== -1 && <span className="text-secondary-light"> (IDL #{l.idl})</span>}</p>
        <Star fill={fav ? "currentColor" : "none"} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(String(l.id)); }}
          className={clsx("size-6.5 ml-auto cursor-pointer transition-opacity", fav ? "opacity-80 group-hover:opacity-100" : "opacity-0 group-hover:opacity-80 hover:opacity-100")} />
      </Link>
    );
  };
  return (
    <section className="flex shrink-0 w-screen snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/4 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden bg-background-dark rounded-2xl">
      <div className="flex flex-col items-center gap-4 w-full">
        <div className="pt-4 pb-2 w-5/6">
          {/* AREDL: the other list opens clean, without the search, filters or time machine date */}
          <Tabs size="md" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={(m) => { const first = levels.filter((l) => !!l.platformer === (m === "platformer")).sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9))[0]; if (first) nav({ to: "/list/$id", params: { id: String(first.id) }, search: m === "platformer" ? { list: m } : {} } as never); else nav({ to: "/list", search: m === "platformer" ? { list: m } : {} } as never); }} />
        </div>
        <div className="flex justify-between items-center mb-2 w-11/12">
          <SearchBar value={sp.search || ""} onChange={(q) => setSearch({ search: q || undefined })} />
          <button type="button" aria-label="Open list filters" onClick={() => setOpen("filters")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <Funnel size={32} />
            {hasSettings(filters) && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          <button type="button" aria-label="Open time machine" onClick={() => setOpen("time")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <ClockFading size={32} />
            {sp.time_machine && <span className="absolute -right-1 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          {open === "filters" && <ListSettings levels={levels} platformer={mode === "platformer"} value={filters} view={view} onClose={() => setOpen("")}
            onApply={(f, v) => { setView(v); try { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch { /* not saved */ } setSearch({ filters: isDefault(f) ? undefined : f }); setOpen(""); }} />}
          {open === "time" && <TimeMachine value={sp.time_machine} platformer={mode === "platformer"} first={earliest(changes.filter((c) => !!c.platformer === (mode === "platformer")))} onClose={() => setOpen("")} onApply={(iso) => { setSearch({ time_machine: iso }); setOpen(""); }} />}
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-305px)] w-full">
          <ScrollView className="min-h-0 flex-1 px-3 w-full">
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
                    <div className={clsx("flex items-center gap-3", NLW_TEXT[s.tier])}>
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
          </ScrollView>
        </div>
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
