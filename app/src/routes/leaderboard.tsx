import { ScrollArea } from "../components/ui/scroll";
import { Pager, Picker } from "../components/Picker";
import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { keepList, oneOf, pageNo, text, useList, useSetUrl, useUrl } from "../lib/url";
import { cn } from "../lib/cn";
import { Funnel } from "lucide-react";
import { get, readAt, type LeaderboardPage, type LevelRef } from "../lib/api";
import { Flag, LevelChip, ListTabs, SearchBar, Tabs, fmtNum } from "../components/aredl";
import { DataTable, type Column } from "../components/ui/table";
import { COUNTRIES } from "../lib/countries";
import { BTN_OUTLINE, BTN_PRIMARY, BTN_SECONDARY, CheckBox, CloseButton, Dialog, H3, Radios, } from "../components/SettingsDialog";
import { Avatar } from "../components/Avatar";
import { useRelative } from "../lib/time";

type Tab = "users" | "countries" | "clans";
type Cols = { extremes: number; hardest: LevelRef | null; level_points: number };
type Country = Cols & { rank: number; country: string; country_name: string; total_points: number; players: number };
type Clan = Cols & { tag: string | null; name: string | null; members: { name: string; total_points: number }[]; total_points: number };

export const Route = createFileRoute("/leaderboard")({
  validateSearch: (s: Record<string, unknown>): { list?: "platformer"; type?: Tab; country?: string; clan?: string } => ({ list: s.list === "platformer" ? "platformer" : undefined, type: s.type === "countries" || s.type === "clans" ? s.type : s.tab === "countries" || s.tab === "clans" ? s.tab : undefined, country: typeof s.country === "string" && /^[a-z]{2}$/i.test(s.country) ? s.country.toLowerCase() : undefined, clan: typeof s.clan === "string" && s.clan.trim() ? s.clan.trim().slice(0, 12) : undefined }),
  loaderDeps: ({ search: { list } }) => ({ list }),
  // each list (classic, platformer) has its own points and ranks
  loader: async ({ deps }) => {
    const plat = deps.list ? "list=platformer" : "", users = "/leaderboard?per_page=200" + (plat && "&" + plat);
    const [board, countries, clans] = await Promise.all([
      get<LeaderboardPage>(users),
      get<Country[]>("/countries" + (plat && "?" + plat)).catch(() => [] as Country[]),
      get<Clan[]>("/clans" + (plat && "?" + plat)).catch(() => [] as Clan[]),
    ]);
    return { board: board.data, countries, clans, at: readAt(users) };
  },
  head: () => ({ meta: [{ title: "Leaderboard" }] }),
  component: Leaderboard,
});

const PER = 20;
const LG = "hidden lg:table-cell"; // columns phones don't have
const TABLE = { styledHeader: true, className: "!clamp-[text-xs-base-clamp] p-2" };

type SortBy = "total" | "points" | "count" | "hardest";
const userKey = (by: SortBy) => (u: LeaderboardPage["data"][number]) => (by === "total" ? -u.total_points : by === "points" ? -u.level_points : by === "count" ? -u.extremes : u.hardest?.position ?? 1e9);
// countries and clans: AREDL ranks them by points (whichever points sort is picked), level count or hardest level
function ranked<T extends Cols>(rows: T[], by: SortBy): { row: T; rank: number }[] {
  const f = (c: T) => (by === "count" ? -c.extremes : by === "hardest" ? c.hardest?.position ?? 1e9 : -c.level_points);
  return rows.slice().sort((a, b) => f(a) - f(b)).map((row) => ({ row, rank: rows.filter((x) => f(x) < f(row)).length + 1 }));
}
const GREY = "text-secondary-light font-bold text-[1.2rem]";
const timmys = (n: number) => (n ? n + " timmy" + (n === 1 ? "" : "s") : "-");
const Rank = ({ n }: { n: number }) => <h2 className="clamp-[text-lg-2xl-clamp]">#{n}</h2>;
/** what countries and clans have after their name */
const groupColumns = <T extends Cols>(members: (c: T) => number, chip?: string): Column<{ row: T }>[] => [
  { head: "Points", className: LG, cell: ({ row: c }) => <h3 className={GREY}>{Math.round(c.level_points * 10) / 10} points</h3> },
  { head: <p className="text-center">Timmy count</p>, className: LG, cell: ({ row: c }) => <h3 className={GREY + " text-center px-3"}>{timmys(c.extremes)}</h3> },
  { head: "Hardest", className: LG, cell: ({ row: c }) => (c.hardest ? <LevelChip id={c.hardest.id} name={c.hardest.name} className={cn("font-bold text-[1.2rem] text-secondary-light text-center bg-transparent", chip)} /> : <h3 className={GREY}>-</h3>) },
  { head: "Members", className: LG, cell: ({ row: c }) => <h3 className={GREY}>{members(c)}</h3> },
];
/** a name with its points under it on phones, like AREDL */
function NameCell({ name, points }: { name: string; points: number }) {
  return (
    <>
      <h3 className="hidden lg:block font-bold text-[1.3rem]">{name}</h3>
      <div className="flex-col lg:hidden py-[0.2rem]">
        <h3 className="font-bold text-[1.1rem]">{name}</h3>
        <div className="h-1" />
        <h3 className="text-secondary-light text-[1.2em]">{fmtNum(points)} pts</h3>
      </div>
    </>
  );
}
const ClanChip = ({ tag, className }: { tag: string; className: string }) => (
  <div className="inline-flex flex-row flex-wrap items-center gap-2 clamp-[text-xs-base-clamp]">
    <Link to="/profile/clan/$tag" params={{ tag }} search={keepList}><div className={cn("group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors font-bold text-secondary-foreground bg-transparent p-1", className)}><p>[{tag}]</p></div></Link>
  </div>
);

// AREDL's "Leaderboard Settings" window, and its "Select Country" / "Select Clan" pickers
function LeaderboardSettings({ users, sortBy, cc, clan, clans, onApply, onClose }: { users: boolean; sortBy: SortBy; cc: string; clan: string; clans: { tag: string; name: string }[]; onApply: (o: { sortBy: SortBy; cc: string; clan: string }) => void; onClose: () => void }) {
  const [o, setO] = useState({ sortBy, cc, clan });
  const [pick, setPick] = useState<"country" | "clan" | null>(null);
  const cname = (c: string) => COUNTRIES.find((x) => x[0] === c)?.[1] || c.toUpperCase();
  return (
    <>
      <Dialog title="Leaderboard Settings" onClose={onClose} className="p-8"
        footer={<><CloseButton className={BTN_PRIMARY} onClick={() => onApply(o)}>Apply</CloseButton><CloseButton className={BTN_SECONDARY}>Cancel</CloseButton></>}>
        <div className="grid lg:grid-flow-col gap-2 lg:gap-12 mt-4">
          <div>
            <h3 className={H3}>Sort By</h3>
            <div className="flex flex-col space-y-2">
              <Radios className="flex flex-col gap-2 bg-background-dark h-[30vh] p-4 rounded-xl" value={o.sortBy} onChange={(k) => setO({ ...o, sortBy: k })} options={[["total", "Points (with packs)"], ["points", "Points"], ["count", "Timmy Count"], ["hardest", "Hardest Level"]] as const} />
            </div>
          </div>
          {users && (<>
          <div>
            <h3 className={H3 + " "}>Selected Country</h3>
            <button type="button" className={BTN_OUTLINE} onClick={() => setPick("country")}>
              <span className="text-secondary-foreground flex gap-2 items-center">{o.cc ? <><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + o.cc + ".svg"} alt="" />{cname(o.cc)}</> : "🌍 Global"}</span>
            </button>
          </div>
          <div>
            <h3 className={H3 + " "}>Selected Clan</h3>
            <button type="button" className={BTN_OUTLINE} onClick={() => setPick("clan")}>
              <span className="text-secondary-foreground flex gap-2 items-center">{o.clan || "None"}</span>
            </button>
          </div>
          </>)}
        </div>
      </Dialog>
      {pick === "country" && <Picker kind="country" value={o.cc} items={COUNTRIES.map(([c, n]) => ({ key: c, label: n, img: "/assets/flags/" + c + ".svg" }))} onClose={() => setPick(null)} onSave={(v) => setO({ ...o, cc: v })} />}
      {pick === "clan" && <Picker kind="clan" value={o.clan} items={clans.map((c) => ({ key: c.tag, label: "[" + c.tag + "]" }))} onClose={() => setPick(null)} onSave={(v) => setO({ ...o, clan: v })} />}
    </>
  );
}

function Leaderboard() {
  const { board, countries, clans, at } = Route.useLoaderData();
  const search = Route.useSearch();
  // everything here lives in the address, like AREDL (?type=clans&sort=count&search=…&page=2)
  const setUrl = useSetUrl(), push = useSetUrl(true); // tabs, pages and searches can be undone with the Back button, the settings window replaces
  const tab: Tab = search.type ?? "users";
  const setTab = (t: Tab) => push({ type: t === "users" ? undefined : t, tab: undefined, page: undefined });
  const [, setMode] = useList(true), mode = search.list ?? "classic";
  const [q, setQ] = useUrl("search", "", text(), true);
  const [page, setPage] = useUrl("page", 1, pageNo, true);
  const [filter, setFilter] = useState(false);
  const cc = search.country ?? "", clanTag = search.clan ?? "";
  const [sortBy] = useUrl<SortBy>("sort", "total", oneOf<SortBy>("total", "points", "count", "hardest"));
  const updated = useRelative(at);
  const k = q.trim().toLowerCase();

  const users = useMemo(() => {
    const clanSet = clanTag ? new Set((clans.find((c) => c.tag === clanTag)?.members || []).map((m) => m.name.toLowerCase())) : null;
    const out = board.filter((u) => (!k || u.name.toLowerCase().includes(k)) && (!cc || u.country === cc) && (!clanSet || clanSet.has(u.name.toLowerCase())));
    return sortBy === "total" ? out : out.slice().sort((a, b) => userKey(sortBy)(a) - userKey(sortBy)(b));
  }, [board, k, cc, clanTag, clans, sortBy]);
  // AREDL: the rank shown follows the chosen sort, and counts only the chosen country when there is one
  const userRank = useMemo(() => { const f = userKey(sortBy), pool = board.filter((u) => !cc || u.country === cc).map(f); return (u: (typeof board)[number]) => pool.filter((x) => x < f(u)).length + 1; }, [board, sortBy, cc]);
  const cs = useMemo(() => ranked(countries, sortBy).filter(({ row: c }) => !k || c.country_name.toLowerCase().includes(k)), [countries, k, sortBy]);
  const cl = useMemo(() => ranked(clans.filter((c) => c.extremes > 0), sortBy).filter(({ row: c }) => !k || (c.name || "").toLowerCase().includes(k) || (c.tag || "").toLowerCase().includes(k)), [clans, k, sortBy]);
  const total = tab === "users" ? users.length : tab === "countries" ? cs.length : cl.length;
  const pages = Math.max(1, Math.ceil(total / PER));
  const slice = <T,>(a: T[]) => a.slice((page - 1) * PER, page * PER);
  const tabs = <Tabs size="lg" tabs={[{ value: "users", label: "Users" }, { value: "countries", label: "Countries" }, { value: "clans", label: "Clans" }]} value={tab} onChange={setTab} />;

  return (
      <div className="bg-background-dark rounded-2xl py-4 clamp-[px-2-12-clamp]">
        <div className="flex flex-col lg:flex-row items-center justify-between mr-3">
          <div className="flex flex-col lg:flex-row items-center lg:gap-12">
            <div className="flex items-center">
              <h1 className="text-secondary-foreground clamp-[text-5xl-6xl-clamp] font-semibold">Leaderboard</h1>
            </div>
            <ListTabs className="my-2" size="lg" value={mode} onChange={(m) => setMode(m, { page: undefined })} />
          </div>
          <div className="hidden lg:flex self-end mr-4">Last updated {updated}</div>
        </div>
        <ScrollArea className="w-full h-[calc(100vh-230px)]">
            <div className="mr-4">
              <div className="relative w-full flex flex-col gap-2">
                <div className="flex mx-auto lg:hidden">{tabs}</div>
                <div className="flex w-full justify-between items-center py-2">
                  <div className="flex w-full gap-4">
                    <SearchBar value={q} onChange={(v) => setQ(v, { page: undefined })} />
                    <div className="flex gap-2 items-center">
                      <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)}>
                        <Funnel size={40} className={"mx-2 transition-colors text-secondary-light hover:text-secondary-foreground cursor-pointer"} />
                      </button>
                      {filter && <LeaderboardSettings users={tab === "users"} sortBy={sortBy} cc={cc} clan={clanTag} clans={clans.filter((c) => c.tag).map((c) => ({ tag: c.tag!, name: c.name || "" }))} onClose={() => setFilter(false)} onApply={(o) => { setUrl({ sort: o.sortBy === "total" ? undefined : o.sortBy, country: o.cc, clan: o.clan, search: undefined, page: undefined }); }} />}
                      <div className="hidden lg:block">{tabs}</div>
                    </div>
                  </div>
                  <div className="items-center space-x-2 py-4 pl-4 hidden md:flex">
                    <Pager page={page} pages={pages} setPage={setPage} />
                  </div>
                </div>
                {tab === "users" ? (
                  <DataTable {...TABLE} rows={slice(users)} id={(u) => u.name} rowClass={() => "h-5 last:h-14"} link={(u) => ({ to: "/profile/user/$name", params: { name: u.name }, search: keepList })}
                    columns={[
                      { head: "Rank", cell: (u) => <Rank n={userRank(u)} /> },
                      { head: "Player", cell: (u) => (
                        <div className="flex items-center gap-x-2">
                          <Avatar name={u.name} badge={u.featured_badge} className="size-9 mr-1 z-100" />
                          <Flag cc={u.country} />
                          <div className="hidden lg:flex items-center">
                            {u.clan?.tag && <ClanChip tag={u.clan.tag} className="text-[1.3rem]" />}
                            <h3 className="font-bold text-[1.3rem]">{u.name}</h3>
                          </div>
                          <div className="flex-col lg:hidden py-[0.2rem]">
                            <div className="flex items-center">
                              {u.clan?.tag && <ClanChip tag={u.clan.tag} className="text-[1.1rem]" />}
                              <h3 className="font-bold text-[1.1rem]">{u.name}</h3>
                            </div>
                            <div className="h-1" />
                            <h3 className="text-secondary-light text-[1.2em]">{fmtNum(sortBy === "points" ? u.level_points : u.total_points)} pts</h3>
                          </div>
                        </div>
                      ) },
                      { head: sortBy === "points" ? "Points" : "Points (with packs)", className: LG, cell: (u) => <h3 className="text-secondary-light font-bold text-[1.2em]">{fmtNum(sortBy === "points" ? u.level_points : u.total_points)} points</h3> },
                      { head: "Hardest", className: LG, cell: (u) => (u.hardest ? <LevelChip id={u.hardest.id} name={u.hardest.name} className="font-bold text-[1.2rem] text-secondary-light p-1 bg-transparent" /> : <h3 className={GREY}>-</h3>) },
                      { head: "Timmy count", className: LG, cell: (u) => <h3 className={GREY}>{timmys(u.extremes)}</h3> },
                    ]} />
                ) : tab === "countries" ? (
                  <DataTable {...TABLE} rows={slice(cs)} id={({ row: c }) => c.country} link={({ row: c }) => ({ to: "/profile/country/$cc", params: { cc: c.country }, search: keepList })}
                    columns={[
                      { head: "Rank", cell: (r) => <Rank n={r.rank} /> },
                      { head: "Country", cell: ({ row: c }) => <div className="flex items-center gap-3"><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + c.country + ".svg"} alt="" /><NameCell name={c.country_name} points={c.level_points} /></div> },
                      ...groupColumns<Country>((c) => c.players, "text-nowrap whitespace-nowrap"),
                    ]} />
                ) : (
                  <DataTable {...TABLE} rows={slice(cl)} id={({ row: c }) => c.tag || c.name || ""} link={({ row: c }) => ({ to: "/profile/clan/$tag", params: { tag: c.tag || c.name || "" }, search: keepList })}
                    columns={[
                      { head: "Rank", cell: (r) => <Rank n={r.rank} /> },
                      { head: "Clan", cell: ({ row: c }) => <NameCell name={"[" + (c.tag || c.name || "") + "]" + (c.name && c.name !== c.tag ? " " + c.name : "")} points={c.level_points} /> },
                      ...groupColumns<Clan>((c) => c.members.length),
                    ]} />
                )}
                <Pager page={page} pages={pages} setPage={setPage} />
              </div>
            </div>
          </ScrollArea>
      </div>
  );
}
