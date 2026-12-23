import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import clsx from "clsx";
import { Funnel } from "lucide-react";
import { get, type LeaderboardPage, type Level } from "../lib/api";
import { Flag, SearchBar, Tabs, fmtNum } from "../components/aredl";
import { AVATAR_DEFAULT, avatarUrl } from "../lib/avatar";

type Tab = "users" | "countries" | "clans";
type Country = { rank: number; country: string; country_name: string; total_points: number; players: number; extremes: number };
type Clan = { tag: string | null; name: string | null; members: { name: string; total_points: number }[]; total_points: number };

export const Route = createFileRoute("/leaderboard")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => ({ tab: s.tab === "countries" || s.tab === "clans" ? s.tab : undefined }),
  loader: async () => {
    const [board, countries, clans, levels] = await Promise.all([
      get<LeaderboardPage>("/leaderboard?per_page=200"),
      get<Country[]>("/countries").catch(() => [] as Country[]),
      get<Clan[]>("/clans").catch(() => [] as Clan[]),
      get<Level[]>("/levels").catch(() => [] as Level[]),
    ]);
    return { board: board.data, countries, clans, levels };
  },
  head: () => ({ meta: [{ title: "Leaderboard" }] }),
  component: Leaderboard,
});

const TH = "h-12 text-left align-middle font-medium bg-primary text-primary-foreground clamp-text-xs-base p-2";
const TD = "align-middle relative clamp-text-xs-base p-2";
const PAGE_BTN = "inline-flex cursor-pointer items-center justify-center whitespace-nowrap text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg rounded-md h-[clamp(2rem,1.748rem+0.63vw,2.25rem)] px-[clamp(0.625rem,0.501rem+0.31vw,0.75rem)] text-[clamp(0.75rem,0.626rem+0.31vw,0.875rem)]";
const PER = 20;

// A table row that is a link as a whole, like AREDL's (an absolute <a> under the cell content).
function Row({ to, children }: { to: { to: string; params?: Record<string, string> }; children: ReactNode[] }) {
  return (
    <tr className="border-b group relative cursor-pointer hover:bg-secondary transition-colors h-5">
      {children.map((c, i) => (
        <td key={i} className={clsx(TD, i >= 2 && "hidden lg:table-cell")}>
          <div className="relative z-1 pointer-events-none [&_a]:pointer-events-auto">{c}</div>
          <Link {...(to as { to: "/" })} className="absolute inset-0 z-0 cursor-pointer" tabIndex={i ? -1 : 0} aria-hidden={i ? true : undefined} />
        </td>
      ))}
    </tr>
  );
}

function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (n: number) => void }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const plain = "border border-input bg-transparent hover:bg-accent hover:text-primary-foreground";
  return (
    <div className="flex items-center justify-center space-x-2">
      <button type="button" className={clsx(PAGE_BTN, plain)} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      {nums.map((n) => (
        <button key={n} type="button" className={clsx(PAGE_BTN, n === page ? "bg-primary text-primary-foreground hover:bg-accent" : plain)} onClick={() => setPage(n)} aria-current={n === page ? "page" : undefined}>{n}</button>
      ))}
      <button type="button" className={clsx(PAGE_BTN, plain)} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}

function Leaderboard() {
  const { board, countries, clans } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/leaderboard" });
  const tab: Tab = search.tab ?? "users";
  const setTab = (t: Tab) => { setPage(1); navigate({ search: { tab: t === "users" ? undefined : t }, replace: true }); };
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState(false);
  const [cc, setCc] = useState("");
  const [loadedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const mins = Math.floor((now - loadedAt) / 60000);
  const k = q.trim().toLowerCase();

  const users = useMemo(() => (mode === "classic" ? board : []).filter((u) => (!k || u.name.toLowerCase().includes(k)) && (!cc || u.country === cc)), [board, k, mode, cc]);
  const cs = useMemo(() => (mode === "classic" ? countries : []).filter((c) => !k || c.country_name.toLowerCase().includes(k)), [countries, k, mode]);
  const cl = useMemo(() => (mode === "classic" ? clans : []).filter((c) => !k || (c.name || "").toLowerCase().includes(k) || (c.tag || "").toLowerCase().includes(k)), [clans, k, mode]);
  const total = tab === "users" ? users.length : tab === "countries" ? cs.length : cl.length;
  const pages = Math.max(1, Math.ceil(total / PER));
  const slice = <T,>(a: T[]) => a.slice((page - 1) * PER, page * PER);
  const tabs = <Tabs size="text-[clamp(0.875rem,-0.501rem+3.44vw,2.25rem)]" tabs={[{ value: "users", label: "Users" }, { value: "countries", label: "Countries" }, { value: "clans", label: "Clans" }]} value={tab} onChange={setTab} />;

  return (
    <div>
      <div className="bg-background-dark rounded-2xl py-4 px-[clamp(0.5rem,-2rem+6.25vw,3rem)]">
        <div className="flex flex-col lg:flex-row items-center justify-between mr-3">
          <div className="flex flex-col lg:flex-row items-center lg:gap-12">
            <div className="flex items-center">
              <h1 className="text-secondary-foreground text-[clamp(3rem,2.252rem+1.87vw,3.75rem)] leading-[clamp(3rem,2.252rem+1.87vw,3.75rem)] font-semibold">Leaderboard</h1>
            </div>
            <div className="my-2">
              <Tabs size="text-[clamp(0.875rem,-0.501rem+3.44vw,2.25rem)]" tabs={[{ value: "classic", label: "classic" }, { value: "platformer", label: "platformer" }]} value={mode} onChange={(m) => { setMode(m); setPage(1); }} />
            </div>
          </div>
          <div className="hidden lg:flex self-end mr-4">Last updated {mins < 1 ? "just now" : mins + " minute" + (mins === 1 ? "" : "s") + " ago"}</div>
        </div>
        <div className="relative flex min-h-0 flex-col overflow-hidden w-full h-[calc(100vh-230px)]">
          <div className="scroll-area min-h-0 flex-1 px-3 w-full">
            <div className="mr-4">
              <div className="relative w-full flex flex-col gap-2">
                <div className="flex mx-auto lg:hidden">{tabs}</div>
                <div className="flex w-full justify-between items-center py-2">
                  <div className="flex w-full gap-4">
                    <SearchBar value={q} onChange={(v) => { setQ(v); setPage(1); }} />
                    <div className="flex gap-2 items-center relative">
                      <button type="button" aria-label="Filters" aria-expanded={filter} onClick={() => setFilter((f) => !f)}>
                        <Funnel className={clsx("mx-2 transition-colors hover:text-secondary-foreground cursor-pointer", cc ? "text-primary" : "text-secondary-light")} />
                      </button>
                      {filter && (
                        <div className="absolute left-0 top-full z-40 mt-2 w-64 rounded-xl border bg-background-light p-3 shadow-lg">
                          <label className="block text-sm text-secondary-light mb-1" htmlFor="lbcc">Country</label>
                          <select id="lbcc" value={cc} onChange={(e) => { setCc(e.target.value); setPage(1); }} className="w-full rounded-md bg-background-darker p-2 text-secondary-foreground outline-none focus:ring-2 focus:ring-ring">
                            <option value="">All countries</option>
                            {countries.map((c) => <option key={c.country} value={c.country}>{c.country_name}</option>)}
                          </select>
                        </div>
                      )}
                      <div className="hidden lg:block">{tabs}</div>
                    </div>
                  </div>
                  <div className="items-center space-x-2 py-4 pl-4 hidden md:flex">
                    <Pager page={page} pages={pages} setPage={setPage} />
                  </div>
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <div className="relative w-full overflow-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead className="[&_tr]:border-b">
                        {tab === "users" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Player</th><th className={clsx(TH, "hidden lg:table-cell")}>Points (with packs)</th><th className={clsx(TH, "hidden lg:table-cell")}>Hardest</th><th className={clsx(TH, "hidden lg:table-cell")}>Timmy count</th></tr>
                        )}
                        {tab === "countries" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Country</th><th className={clsx(TH, "hidden lg:table-cell")}>Points</th><th className={clsx(TH, "hidden lg:table-cell")}>Players</th><th className={clsx(TH, "hidden lg:table-cell")}>Timmy count</th></tr>
                        )}
                        {tab === "clans" && (
                          <tr className="border-b"><th className={TH}>Rank</th><th className={TH}>Clan</th><th className={clsx(TH, "hidden lg:table-cell")}>Points</th><th className={clsx(TH, "hidden lg:table-cell")}>Members</th></tr>
                        )}
                      </thead>
                      <tbody>
                        {tab === "users" &&
                          slice(users).map((u) => (
                            <Row key={u.name} to={{ to: "/profile/user/$name", params: { name: u.name } }}>
                              {[
                                <h2 key="r" className="clamp-text-lg-2xl">#{u.rank}</h2>,
                                <div key="p" className="flex items-center gap-x-2">
                                  <div className="relative inline-block shrink-0 overflow-visible size-9 mr-1">
                                    <img className="size-9 rounded-full w-full h-full" src={avatarUrl(u.name)} onError={(e) => { e.currentTarget.src = AVATAR_DEFAULT; }} alt="Avatar" />
                                  </div>
                                  <Flag cc={u.country} />
                                  <div className="hidden lg:flex items-center">
                                    {u.clan?.tag && (
                                      <div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-[1.3rem] font-bold text-secondary-foreground bg-transparent p-1"><p>[{u.clan.tag}]</p></div>
                                    )}
                                    <h3 className="font-bold text-[1.3rem]">{u.name}</h3>
                                  </div>
                                  <div className="flex-col lg:hidden py-[0.2rem]">
                                    <div className="flex items-center">
                                      {u.clan?.tag && <div className="rounded-sm text-[1.1rem] font-bold text-secondary-foreground p-1"><p>[{u.clan.tag}]</p></div>}
                                      <h3 className="font-bold text-[1.1rem]">{u.name}</h3>
                                    </div>
                                    <div className="h-1" />
                                    <h3 className="text-secondary-light text-[1.2em]">{fmtNum(u.total_points)}pts</h3>
                                  </div>
                                </div>,
                                <h3 key="pt" className="text-secondary-light font-bold text-[1.2em]">{fmtNum(u.total_points)} points</h3>,
                                u.hardest ? (
                                  <Link key="h" to="/list/$id" params={{ id: String(u.hardest.id) }}>
                                    <div className="group rounded-sm cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors font-bold text-[1.2rem] text-secondary-light p-1 bg-transparent w-fit"><p>{u.hardest.name}</p></div>
                                  </Link>
                                ) : <span key="h" className="text-secondary-light">-</span>,
                                <h3 key="c" className="text-secondary-light font-bold text-[1.2rem]">{u.extremes} timmys</h3>,
                              ]}
                            </Row>
                          ))}
                        {tab === "countries" &&
                          slice(cs).map((c) => (
                            <tr key={c.country} className="border-b group relative hover:bg-secondary transition-colors h-5">
                              <td className={TD}><h2 className="clamp-text-lg-2xl">#{c.rank}</h2></td>
                              <td className={TD}><div className="flex items-center gap-x-3"><img className="min-w-8 min-h-8 max-w-8 max-h-8 object-contain" src={"/assets/flags/" + c.country + ".svg"} alt="" /><h3 className="font-bold text-[1.3rem]">{c.country_name}</h3></div></td>
                              <td className={clsx(TD, "hidden lg:table-cell")}><h3 className="text-secondary-light font-bold text-[1.2em]">{fmtNum(c.total_points)} points</h3></td>
                              <td className={clsx(TD, "hidden lg:table-cell")}><h3 className="text-secondary-light font-bold text-[1.2rem]">{c.players} players</h3></td>
                              <td className={clsx(TD, "hidden lg:table-cell")}><h3 className="text-secondary-light font-bold text-[1.2rem]">{c.extremes} timmys</h3></td>
                            </tr>
                          ))}
                        {tab === "clans" &&
                          slice(cl).map((c, i) => (
                            <tr key={(c.tag || "") + i} className="border-b group relative hover:bg-secondary transition-colors h-5">
                              <td className={TD}><h2 className="clamp-text-lg-2xl">#{(page - 1) * PER + i + 1}</h2></td>
                              <td className={TD}><div className="flex items-center gap-x-2"><p className="text-[1.3rem] font-bold text-secondary-foreground">[{c.tag}]</p><h3 className="font-bold text-[1.3rem]">{c.name}</h3></div></td>
                              <td className={clsx(TD, "hidden lg:table-cell")}><h3 className="text-secondary-light font-bold text-[1.2em]">{fmtNum(c.total_points)} points</h3></td>
                              <td className={clsx(TD, "hidden lg:table-cell")}><h3 className="text-secondary-light font-bold text-[1.2rem]">{c.members.length} members</h3></td>
                            </tr>
                          ))}
                        {total === 0 && (
                          <tr><td colSpan={5} className="p-6 text-center text-secondary-light">{mode === "platformer" ? "No platformer records yet." : "No results."}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="flex justify-center md:hidden py-2"><Pager page={page} pages={pages} setPage={setPage} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
