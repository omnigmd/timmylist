import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { ClockFading, Funnel, Star } from "lucide-react";
import clsx from "clsx";
import { get, type Change, type Level } from "../lib/api";
import { SearchBar, Tabs } from "../components/aredl";
import { useAuth } from "../lib/auth";
import { BTN_DESTRUCTIVE, BTN_PRIMARY, BTN_SECONDARY, Dialog, Radio, SortArrow, SwitchRow } from "../components/SettingsDialog";
import { NLW_BORDER, NLW_TEXT, NLW_TIERS } from "../lib/nlw";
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
const isDefault = (f: Filters) => JSON.stringify({ ...f, sort: f.sort || "rank", desc: !!f.desc }) === JSON.stringify({ ...DEFAULT_FILTERS, sort: "rank", desc: false });

// The three display switches are saved in this browser, like AREDL's own settings
type View = { nlw_view_enabled: boolean; always_show_nlw_color_enabled: boolean; show_clan_completions: boolean };
const VIEW_KEY = "tml-list-view";
const readView = (): View => { try { return { nlw_view_enabled: false, always_show_nlw_color_enabled: false, show_clan_completions: false, ...JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") }; } catch { return { nlw_view_enabled: false, always_show_nlw_color_enabled: false, show_clan_completions: false }; } };
const FAV_KEY = (u: string) => "tml-favs:" + u.toLowerCase();

const RANGE_INPUT = "p-4 text-lg ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-secondary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 rounded-none hover:bg-transparent clamp-[text-sm-lg-clamp] w-18 px-2 py-1 text-center bg-transparent border-b border-secondary-light text-secondary-foreground focus:outline-none focus:border-primary";
const CHECK = "peer h-4 w-4 cursor-pointer shrink-0 rounded-sm border border-secondary-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground";
function Box({ on, onClick, id, className }: { on: boolean; onClick: () => void; id: string; className?: string }) {
  return (
    <button type="button" role="checkbox" id={id} aria-checked={on} data-state={on ? "checked" : "unchecked"} onClick={onClick} className={clsx(CHECK, className)}>
      {on && <span data-state="checked" className="flex items-center justify-center text-current"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-check h-4 w-4"><path d="M20 6 9 17l-5-5" /></svg></span>}
    </button>
  );
}

// AREDL's "List Search Settings" window
function ListSettings({ levels, value, view, onApply, onClose }: { levels: Level[]; value: Filters; view: View; onApply: (f: Filters, v: View) => void; onClose: () => void }) {
  const [f, setF] = useState<Filters>(value);
  const [v, setV] = useState<View>(view);
  const set = (p: Partial<Filters>) => setF({ ...f, ...p });
  const tags = useMemo(() => [...new Set(levels.flatMap((l) => l.tags))].sort(), [levels]);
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
  // a tag goes off -> must have (green) -> must not have (red) -> off
  const cycle = (t: string) => { const n = { ...f.tags }; if (!(t in n)) n[t] = true; else if (n[t]) n[t] = false; else delete n[t]; set({ tags: n }); };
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
            <div role="radiogroup" className="flex flex-col gap-2">
              {([["rank", "Timmylist Rank"], ["enjoyment", "EDEL Enjoyment"], ["records", "Records count"], ["creation_date", "Creation Date"]] as const).map(([k, l]) => <Radio key={k} checked={(f.sort || "rank") === k} onChange={() => set({ sort: k })} label={l} />)}
            </div>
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
              <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                <div className="mb-4 p-2">
                  <h3 className="clamp-[text-sm-lg-clamp] font-semibold">Completion status:</h3>
                  <div role="radiogroup" className="flex flex-col gap-2 mb-2">
                    {([["all", "All Levels"], ["user_completed", "Completed by User"], ["user_uncompleted", "Not completed by User"], ["clan_completed", "Completed by Clan"], ["clan_uncompleted", "Not completed by Clan"]] as const).map(([k, l]) => <Radio key={k} checked={f.completion_status === k} onChange={() => set({ completion_status: k })} label={l} />)}
                  </div>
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
              </div>
            </div>
          </div>
        </div>
        <div className="md:col-span-2">
          <h3 className={H}>Tags</h3>
          <div className="bg-background-dark  lg:h-[40vh] rounded-lg p-4 w-full">
            <div className="relative flex min-h-0 flex-col overflow-hidden h-full">
              <div className="scroll-area min-h-0 flex-1 px-3 w-full">
                <div className="flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <button key={t} type="button" onClick={() => cycle(t)} className={clsx("px-2 py-1 clamp-[text-xs-sm-clamp] font-medium rounded cursor-pointer transition-colors", !(t in f.tags) ? "bg-background-light text-secondary-light hover:bg-secondary hover:text-secondary-foreground" : f.tags[t] ? "bg-confirm text-secondary-foreground hover:bg-confirm-transparent" : "bg-destructive text-secondary-foreground hover:bg-destructive-transparent")}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

// AREDL's "Time Machine" window
function TimeMachine({ value, first, onApply, onClose }: { value?: string; first: Date | null; onApply: (iso?: string) => void; onClose: () => void }) {
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [v, setV] = useState(() => local(value ? new Date(value) : new Date()));
  const firstText = first ? new Date(first.getTime() + first.getTimezoneOffset() * 60000).toLocaleString("en-US") : "the day the list started";
  return (
    <Dialog title="Time Machine" width="w-xl" onClose={onClose}
      sub={"Enter the date you want to see the state of the list at. Note that the earliest available date is " + firstText + ", as that is when the Timmylist was first created."}
      footer={<>
        <button type="button" className={BTN_PRIMARY} onClick={() => { const d = new Date(v); onApply(Number.isNaN(d.getTime()) ? undefined : d.toISOString()); }}>Apply</button>
        <button type="button" className={BTN_SECONDARY} onClick={onClose}>Cancel</button>
        <button type="button" className={BTN_DESTRUCTIVE} onClick={() => onApply(undefined)}>Reset</button>
      </>}>
      <div className="flex flex-col">
        <input id="time_machine" type="datetime-local" value={v} min={first ? local(first) : undefined} max={local(new Date())} onChange={(e) => setV(e.target.value)}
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
  const nav = useNavigate({ from: "/list" });
  const setSearch = (p: Partial<Search>) => nav({ search: (old: Search) => ({ ...old, ...p }), replace: true });
  const filters = sp.filters || DEFAULT_FILTERS;
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [open, setOpen] = useState<"" | "filters" | "time">("");
  const [view, setView] = useState<View>(readView);
  const A = useAuth();
  const me = A.profile?.username || "";
  const [done, setDone] = useState<Set<string> | null>(null);
  const [clanDone, setClanDone] = useState<Set<string> | null>(null);
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => {
    if (!me) { setDone(null); setClanDone(null); setFavs([]); return; }
    try { setFavs(JSON.parse(localStorage.getItem(FAV_KEY(me)) || "[]")); } catch { setFavs([]); }
    get<{ records: { level: { id: number | string } | null }[]; clan: { tag: string | null } | null }>("/users/" + encodeURIComponent(me)).then((u) => {
      setDone(new Set(u.records.map((r) => String(r.level?.id))));
      if (u.clan?.tag) get<{ completed: { level: { id: number | string } }[] }>("/clans/" + encodeURIComponent(u.clan.tag)).then((c) => setClanDone(new Set(c.completed.map((x) => String(x.level.id)))), () => setClanDone(null));
      else setClanDone(null);
    }, () => setDone(null));
  }, [me]);
  const toggleFav = (id: string) => { const n = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id]; setFavs(n); try { localStorage.setItem(FAV_KEY(me), JSON.stringify(n)); } catch { /* not saved */ } };
  const params = useParams({ strict: false }) as { id?: string };
  const active = useRef<HTMLAnchorElement>(null);
  const tm = sp.time_machine ? new Date(sp.time_machine) : null;
  const base = useMemo(() => (tm ? listAt(levels, changes, tm) : levels), [levels, changes, sp.time_machine]);
  const shown = useMemo(() => {
    const k = (sp.search || "").trim().toLowerCase(), f = filters, R = f.ranges;
    const inR = (x: number | null | undefined, r: Range) => (r.from === undefined || (x != null && x >= r.from)) && (r.to === undefined || (x != null && x <= r.to));
    let out = base.filter((l) => !!l.platformer === (mode === "platformer"))
      .filter((l) => !k || l.name.toLowerCase().includes(k) || String(l.position) === k.replace("#", "") || String(l.level_id) === k)
      .filter((l) => inR(l.position, R.position) && inR(l.records_count ?? 0, R.records) && (R.edel_enjoyment.from === undefined && R.edel_enjoyment.to === undefined || inR(l.edel_enjoyment, R.edel_enjoyment)) && (R.gddl_tier.from === undefined && R.gddl_tier.to === undefined || inR(l.gddl_tier, R.gddl_tier)))
      .filter((l) => Object.entries(f.tags).every(([t, want]) => l.tags.includes(t) === want))
      .filter((l) => !f.tiers.length || (l.nlw_tier && f.tiers.includes(l.nlw_tier)))
      .filter((l) => !f.favorited_by_user || favs.includes(String(l.id)));
    const id = (l: Level) => String(l.id);
    if (done && f.completion_status === "user_completed") out = out.filter((l) => done.has(id(l)));
    if (done && f.completion_status === "user_uncompleted") out = out.filter((l) => !done.has(id(l)));
    if (clanDone && f.completion_status === "clan_completed") out = out.filter((l) => clanDone.has(id(l)));
    if (clanDone && f.completion_status === "clan_uncompleted") out = out.filter((l) => !clanDone.has(id(l)));
    const sort = f.sort || "rank";
    const key = (l: Level) => (sort === "enjoyment" ? -(l.edel_enjoyment ?? -1) : sort === "records" ? -(l.records_count ?? 0) : sort === "creation_date" ? -(Date.parse(l.created_at || "") || l.level_id || 0) : l.position ?? 1e9);
    out = out.slice().sort((a, b) => key(a) - key(b) || (a.position ?? 1e9) - (b.position ?? 1e9));
    if (f.desc) out.reverse();
    return out;
  }, [base, mode, sp.search, filters, done, clanDone, favs]);
  // NLW View: one section per tier, hardest first; levels with no tier are left out, like AREDL
  const sections = useMemo(() => (view.nlw_view_enabled ? NLW_TIERS.map((t) => ({ tier: t as string, rows: shown.filter((l) => l.nlw_tier === t) })).filter((s) => s.rows.length) : [{ tier: "", rows: shown }]), [shown, view.nlw_view_enabled]);
  // bring the open level into view inside the list only (scrollIntoView would also nudge the phone layout sideways)
  useEffect(() => {
    const el = active.current, sc = el?.closest(".scroll-area") as HTMLElement | null;
    if (!el || !sc) return;
    const r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if (r.top < b.top) sc.scrollTop -= b.top - r.top; else if (r.bottom > b.bottom) sc.scrollTop += r.bottom - b.bottom;
  }, [params.id]);
  const row = (l: Level) => {
    const on = String(l.id) === params.id, tier = l.nlw_tier && (view.nlw_view_enabled || view.always_show_nlw_color_enabled) ? l.nlw_tier : "";
    const fav = favs.includes(String(l.id)), clan = view.show_clan_completions && clanDone?.has(String(l.id)) && !done?.has(String(l.id));
    return (
      <Link
        key={l.id}
        ref={on ? active : undefined}
        to="/list/$id"
        params={{ id: String(l.id) }}
        search={(old: Search) => old}
        className={clsx(
          "p-1.5 rounded-md my-0.5 group flex w-full items-center transition cursor-pointer focus-visible:bg-primary focus-visible:text-primary-foreground outline-none",
          tier ? "border-l-8 " + NLW_BORDER[tier] : "pl-3.5",
          on ? "bg-primary hover:bg-primary text-primary-foreground hover:text-primary-foreground transition-none" : "bg-background-lighttransparent hover:bg-secondary-light",
          clan && "inset-ring-3 inset-ring-confirm/30",
        )}
      >
        <p className="w-20 text-center clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp]">{l.position ? "#" + l.position : "-"}</p>
        <p className="text-start clamp-[text-xl-2xl-clamp] lg:clamp-[text-sm-lg-clamp] truncate ">{l.name}</p>
        {me && (
          <Star fill={fav ? "currentColor" : "none"} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(String(l.id)); }}
            className={clsx("size-6.5 ml-auto cursor-pointer transition-opacity", fav ? "opacity-80 group-hover:opacity-100" : "opacity-0 group-hover:opacity-80 hover:opacity-100")} />
        )}
      </Link>
    );
  };
  return (
    <section className="flex shrink-0 w-screen snap-center overflow-y-hidden lg:snap-none lg:shrink lg:basis-1/4 lg:min-w-0 lg:flex-col lg:w-max lg:flex-1 h-full lg:overflow-x-hidden bg-background-dark rounded-2xl">
      <div className="flex flex-col items-center gap-4 w-full">
        <div className="pt-4 pb-2 w-5/6">
          <Tabs size="md" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={setMode} />
        </div>
        <div className="flex justify-between items-center mb-2 w-11/12">
          <SearchBar value={sp.search || ""} onChange={(q) => setSearch({ search: q || undefined })} />
          <button type="button" aria-label="Open list filters" onClick={() => setOpen("filters")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <Funnel />
            {!isDefault(filters) && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          <button type="button" aria-label="Open time machine" onClick={() => setOpen("time")} className="relative mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer">
            <ClockFading />
            {sp.time_machine && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-primary" />}
          </button>
          {open === "filters" && <ListSettings levels={levels} value={filters} view={view} onClose={() => setOpen("")}
            onApply={(f, v) => { setView(v); try { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch { /* not saved */ } setSearch({ filters: isDefault(f) ? undefined : f }); setOpen(""); }} />}
          {open === "time" && <TimeMachine value={sp.time_machine} first={earliest(changes)} onClose={() => setOpen("")} onApply={(iso) => { setSearch({ time_machine: iso }); setOpen(""); }} />}
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden h-[calc(100vh-305px)] w-full">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            {sections.map((s) => (
              <div key={s.tier || "all"}>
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
            {!shown.length || !sections.length ? <p className="text-center text-secondary-light p-4">No levels found.</p> : null}
          </div>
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
      <Outlet />
    </div>
  );
}
